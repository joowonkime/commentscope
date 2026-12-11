"""An immutable, explicitly curated example, separate from each visitor's work."""
import json
from pathlib import Path

from filter_comments import digest
from group_comments import require
from perspective_agents import ChatSession, clone
from web_data import ROOT, WebData


class NoModel:
    def structured(self, *args, **kwargs):
        raise ValueError('The recorded example only uses prepared content.')


def snapshot_path(root):
    deployed = Path(root)/'04_web/example_journey.json'
    return deployed if deployed.exists() else ROOT/'examples/four-day-week.json'


def available(root):
    try:
        snapshot = json.loads(snapshot_path(root).read_text())
        catalog = json.loads((Path(root)/'04_web/catalog.json').read_text())
        return snapshot['source_fingerprint'] == catalog['fingerprint']
    except (OSError, ValueError, KeyError, TypeError):
        return False


class RecordedStore:
    def __init__(self, snapshot):
        self.records = {'rooms/'+rid: room for rid, room in snapshot['rooms'].items()}
        self.records['profile/state'] = {'initial_opinion': snapshot['initial_opinion'], 'saved_evidence': []}

    def load(self, key):
        return clone(self.records.get(key))

    def list_ids(self, collection):
        return [key.split('/')[1] for key in self.records if key.startswith(collection+'/')]

    def save(self, *args, **kwargs):
        raise ValueError('This is a recorded example. Start your own session to make changes.')

    delete = save


class RecordedData(WebData):
    def __init__(self, root):
        super().__init__(root, NoModel())
        self.snapshot = json.loads(snapshot_path(root).read_text())
        sample = self.snapshot
        require(sample['source_fingerprint'] == self.fingerprint and sample['bundle_sha256'] == self.bundle['meta']['content_sha256'], 'Recorded example does not match its source analysis.')
        require(sample['default_room_id'] in sample['rooms'], 'Missing recorded conversation.')
        store = RecordedStore(sample)
        for rid, state in sample['rooms'].items():
            require(state['initial_opinion'] == sample['initial_opinion'] and state.get('web_paused') is True, 'Recorded conversations must share the initial view and stay paused.')
            ChatSession(self.bundle, self.output/'rooms'/f'{rid}.json', storage=store)
        require(set(sample['comparisons']) == set(self.profiles), 'Every perspective needs a prepared comparison.')
        for item in sample['reflection']['items']:
            require(not item['before_quote'] or item['before_quote'] in sample['initial_opinion'], 'Recorded reflection quotes a different initial view.')
            require(not item['now_quote'] or item['now_quote'] in sample['current_view'], 'Recorded reflection quotes a different current view.')
            moment = item.get('moment')
            if moment:
                state = sample['rooms'].get(moment['room_id'])
                require(state is not None, 'Reflection points outside the recorded example.')
                message = next((m for m in state['messages'] if m['message_id'] == moment['message_id'] and m['role'] == 'agent'), None)
                require(message is not None and moment['quote'] in message['text'], 'Recorded discussion quote is not exact.')
                require(not moment['user_quote'] or any(moment['user_quote'] in m['text'] for m in state['messages'] if m['role'] == 'user'), 'Recorded user quote is not exact.')
        localized_path = self.output/'example_journey.ko.json'
        if not localized_path.exists():
            localized_path = ROOT/'examples/locales/four-day-week.ko.json'
        self.korean = json.loads(localized_path.read_text()) if localized_path.exists() else None
        if self.korean and self.korean.get('source_sha256') != digest(sample):
            self.korean = None

    def catalog(self):
        catalog = super().catalog()
        sample = self.snapshot
        catalog.update(fingerprint=digest(['recorded-example-v1', sample]), read_only=True,
                       walkthrough={k: clone(sample[k]) for k in ('initial_opinion', 'current_view', 'default_room_id', 'reflection')})
        return catalog

    def localized_catalog(self, language='en'):
        catalog = super().localized_catalog(language)
        if language == 'ko' and self.korean:
            catalog['walkthrough'].update({key: clone(self.korean[key]) for key in ('initial_opinion', 'current_view', 'reflection')})
            for item in catalog['walkthrough']['reflection']['items']:
                moment = item.get('moment')
                if moment:
                    message = next(m for m in self.snapshot['rooms'][moment['room_id']]['messages'] if m['message_id'] == moment['message_id'])
                    moment['speaker'] = self.profiles[message['sender_id']]['name']
        return catalog

    def localize_room(self, room, language='en'):
        result = clone(room)
        if language != 'ko' or not self.korean or result['room_id'] not in self.korean['rooms']:
            return result
        translated = self.korean['rooms'][result['room_id']]
        result.update(title=translated['title'], initial_opinion=self.korean['initial_opinion'])
        for message in result.get('messages', []):
            if message['message_id'] in translated['messages']:
                message.update(text=translated['messages'][message['message_id']], segments=[], language='ko')
        if result.get('messages'):
            result['preview'] = result['messages'][-1]['text'][:100]
        return result

    def valid_opinion(self, opinion):
        return opinion == self.snapshot['initial_opinion'] or bool(self.korean and opinion == self.korean['initial_opinion'])

    def alignment(self, opinion, language='en'):
        require(self.valid_opinion(opinion), 'The recorded example has a fixed initial view.')
        result = clone(self.snapshot['alignment'])
        if language == 'ko' and self.korean:
            for agent in result['agents']:
                agent.update(self.korean['alignment'][agent['agent_id']])
        return result

    def compare(self, aid, opinion, language='en'):
        require(self.valid_opinion(opinion) and aid in self.snapshot['comparisons'], 'Choose a recorded perspective.')
        result = clone(self.snapshot['comparisons'][aid])
        if language == 'ko' and self.korean:
            result.update(self.korean['comparisons'][aid])
            # Highlights must remain exact substrings of the displayed initial view.
            for key in ('similar_quotes', 'different_quotes'):
                result[key] = [quote for quote in result[key] if quote in opinion]
        return result

    def comments(self, originals):
        result = []
        for comment in originals:
            translation = self.translator.cache.get(digest(['en', comment['text']]))
            result.append({**self.comment(comment, translation or comment['text']), 'translation_pending': translation is None})
        return result
