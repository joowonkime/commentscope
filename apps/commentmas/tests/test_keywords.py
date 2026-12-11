import json
import shutil
import tempfile
import unittest
from pathlib import Path

from recorded_example import NoModel
from web_data import ROOT, WebData

SAMPLE = ROOT/'examples/sample-analysis'


class LabelClient:
    """Answers in reverse order; optionally drops the first label to simulate a miscount."""
    def __init__(self, drop=0):
        self.calls, self.drop = 0, drop

    def structured(self, system, payload, schema, name):
        self.calls += 1
        items = payload['items'][::-1]
        if self.calls <= self.drop:
            items = items[1:]
        return {'data': {'labels': [{'id': x['id'], 'en': f"Label {x['id']}.", 'ko': f"키워드 {x['id'].split(':')[-1]}"} for x in items]}}


class KeywordTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)/'analysis'
        shutil.copytree(SAMPLE, self.root)

    def tearDown(self):
        self.tmp.cleanup()

    def test_bundled_example_keywords_need_no_model_and_match_profile_items(self):
        data = WebData(self.root, NoModel())
        for language in ('en', 'ko'):
            agents = data.keywords(language)['agents']
            for p in data.bundle['agents']:
                self.assertEqual(len(agents[p['agent_id']]['arguments']), len(p['key_arguments']))
                self.assertEqual(len(agents[p['agent_id']]['variations']), len(p['within_group_variations']))

    def test_labels_are_matched_by_id_not_position(self):
        (self.root/'04_web/keywords.json').unlink()
        data = WebData(self.root, LabelClient())
        agents = data.keywords('en')['agents']
        self.assertEqual(agents['g1']['arguments'][0], 'Label g1:arguments:0')
        self.assertEqual(agents['g1']['variations'][1], 'Label g1:variations:1')
        self.assertEqual(data.keywords('ko')['agents']['g1']['arguments'][0], '키워드 0')
        self.assertEqual(json.loads((self.root/'04_web/keywords.json').read_text())['fingerprint'], data.fingerprint)

    def test_a_missing_label_is_retried_once_then_rejected(self):
        (self.root/'04_web/keywords.json').unlink()
        client = LabelClient(drop=1)
        WebData(self.root, client).keywords('en')
        self.assertEqual(client.calls, 2)
        (self.root/'04_web/keywords.json').unlink()
        with self.assertRaisesRegex(ValueError, 'one keyword'):
            WebData(self.root, LabelClient(drop=2)).keywords('en')


if __name__ == '__main__':
    unittest.main()
