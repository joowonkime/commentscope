import unittest

from prepare_portable_demo import digest, portable_translation


class PortableTranslationTests(unittest.TestCase):
    def setUp(self):
        self.authored = {"source_fingerprint": "original", "rooms": {"one": "Example text"}}
        self.portable = {**self.authored, "source_fingerprint": "portable"}
        self.translation = {"source_sha256": digest(self.authored), "rooms": {"one": "예시"}}

    def test_identical_walkthrough_can_use_its_translation(self):
        expected = {**self.translation, "source_sha256": digest(self.portable)}
        self.assertEqual(portable_translation(self.authored, self.portable, self.translation), expected)
        self.assertEqual(portable_translation(self.authored, self.portable, expected), expected)

    def test_changed_content_or_unrelated_translation_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "walkthroughs differ"):
            portable_translation(self.authored, {**self.portable, "rooms": {}}, self.translation)
        with self.assertRaisesRegex(ValueError, "does not belong"):
            portable_translation(self.authored, self.portable, {**self.translation, "source_sha256": "other"})
