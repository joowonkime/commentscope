import json
import re
import shutil
import tempfile
import unittest
from pathlib import Path

from recorded_example import NoModel, RecordedData
from web_data import DEFAULT_DATA, WebData


class DisplayClient:
    def __init__(self):
        self.calls = []

    def structured(self, system, payload, schema, name):
        self.calls.append((name, system))
        korean = 'Korean' in system
        if name == 'compare_view':
            return {'data': {'similar': '함께 쉬는 시간을 중요하게 봐요.' if korean else 'You both value time off.',
                             'different': '근무 방식에 차이가 있어요.' if korean else 'You prefer different schedules.',
                             'consideration': '서비스 공백은 어떻게 메울까요?' if korean else 'How would you cover services?',
                             'similar_quotes': [payload['user_view']], 'different_quotes': []}}
        if name == 'view_alignment':
            return {'data': {'agents': [{'agent_id': profile['agent_id'], 'score': 60, 'novelty': 50,
                                        'reason': '휴식의 가치를 공유해요.' if korean else 'You both value rest.',
                                        'new_point': '근무 방식도 고려해 보세요.' if korean else 'Consider different schedules.'}
                                       for profile in payload['perspectives']]}}
        raise AssertionError('Unexpected model call: '+name)


class LocalizationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        for relative in ('01_filter/filtered.json', '02_group/groups.json', '03_agents/agents.json', '04_web/catalog.json', '04_web/translations.json'):
            target = self.root/relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(DEFAULT_DATA/relative, target)

    def tearDown(self):
        self.tmp.cleanup()

    def test_korean_catalog_uses_original_profiles_without_model_calls_or_source_changes(self):
        data = WebData(self.root, NoModel())
        original = data.catalog()
        korean = data.localized_catalog('ko')
        self.assertEqual(korean['fingerprint'], original['fingerprint'])
        for card in korean['agents']:
            profile = data.profiles[card['agent_id']]
            self.assertEqual(card['title'], profile['name'])
            self.assertEqual(card['full_stance'], profile['stance'])
            self.assertEqual(card['arguments'][0]['text'], profile['key_arguments'][0]['argument'])
        self.assertEqual(data.catalog(), original)
        self.assertEqual(data.localized_catalog('en')['agents'], original['agents'])

    def test_comparison_and_alignment_caches_are_separate_for_each_language(self):
        client = DisplayClient()
        data = WebData(self.root, client)
        for language in ('en', 'ko'):
            comparison = data.compare('g1', 'More time off matters to me.', language)
            alignment = data.alignment('More time off matters to me.', language)
            self.assertEqual(bool(re.search('[가-힣]', comparison['similar'])), language == 'ko')
            self.assertEqual(bool(re.search('[가-힣]', alignment['agents'][0]['reason'])), language == 'ko')
            self.assertEqual(comparison['similar_quotes'], ['More time off matters to me.'])
        self.assertEqual(len(client.calls), 4)
        for language in ('en', 'ko'):
            data.compare('g1', 'More time off matters to me.', language)
            data.alignment('More time off matters to me.', language)
        self.assertEqual(len(client.calls), 4)

    def test_korean_recorded_example_keeps_ids_and_exact_reflection_quotes(self):
        data = RecordedData(self.root)
        self.assertIsNotNone(data.korean)
        original = json.dumps(data.snapshot, ensure_ascii=False, sort_keys=True)
        catalog = data.localized_catalog('ko')
        walkthrough = catalog['walkthrough']
        self.assertIn('주 4일제', walkthrough['initial_opinion'])
        self.assertEqual(catalog['fingerprint'], data.catalog()['fingerprint'])
        for item in walkthrough['reflection']['items']:
            self.assertTrue(not item['before_quote'] or item['before_quote'] in walkthrough['initial_opinion'])
            self.assertTrue(not item['now_quote'] or item['now_quote'] in walkthrough['current_view'])
            moment = item['moment']
            translated = data.korean['rooms'][moment['room_id']]['messages']
            self.assertIn(moment['quote'], translated[moment['message_id']])
            self.assertTrue(not moment['user_quote'] or any(moment['user_quote'] in text for text in translated.values()))
        for rid, state in data.snapshot['rooms'].items():
            localized = data.localize_room({'room_id': rid, 'messages': state['messages']}, 'ko')
            self.assertEqual([m['message_id'] for m in localized['messages']], [m['message_id'] for m in state['messages']])
            self.assertTrue(all(m['language'] == 'ko' for m in localized['messages']))
        self.assertEqual(data.compare('g1', walkthrough['initial_opinion'], 'ko')['similar'], data.korean['comparisons']['g1']['similar'])
        self.assertIn('휴일', data.alignment(walkthrough['initial_opinion'], 'ko')['agents'][0]['reason'])
        self.assertEqual(json.dumps(data.snapshot, ensure_ascii=False, sort_keys=True), original)
