import unittest
from types import SimpleNamespace
from unittest.mock import patch

from google.auth.exceptions import RefreshError
from local_credentials import GcloudToken


class LocalCredentialTests(unittest.TestCase):
    def test_local_requests_include_the_quota_project_required_by_firebase_auth(self):
        with patch('local_credentials.shutil.which', return_value='/usr/local/bin/gcloud'), \
             patch('local_credentials.subprocess.run', return_value=SimpleNamespace(returncode=0, stdout='test-token\n')):
            credential = GcloudToken('review-test')
            credential.refresh(None)
            headers = {}
            credential.apply(headers)
            self.assertEqual(headers['x-goog-user-project'], 'review-test')
            self.assertEqual(headers['authorization'], 'Bearer test-token')
            self.assertEqual(credential.with_quota_project('another-project').quota_project_id, 'another-project')

    def test_expired_login_reports_recovery_without_exposing_cli_output(self):
        with patch('local_credentials.shutil.which', return_value='/usr/local/bin/gcloud'), \
             patch('local_credentials.subprocess.run', return_value=SimpleNamespace(returncode=1, stdout='', stderr='private-credential-detail')):
            credential = GcloudToken('review-test')
            with self.assertRaises(RefreshError) as result:
                credential.refresh(None)
            self.assertIn('gcloud auth login', str(result.exception))
            self.assertNotIn('private-credential-detail', str(result.exception))
