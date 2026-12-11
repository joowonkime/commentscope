"""Explicit, loopback-only development credentials using the owner's gcloud login.

No token or service-account key is written to the project. Deployments continue
to use Application Default Credentials through FirebaseBackend's default path.
"""
import shutil
import subprocess
from datetime import datetime, timedelta, timezone

from firebase_admin.credentials import Base
from google.auth.credentials import CredentialsWithQuotaProject
from google.auth.exceptions import RefreshError


class GcloudToken(CredentialsWithQuotaProject):
    def __init__(self, project_id):
        super().__init__()
        self._quota_project_id = project_id
        self.executable = shutil.which('gcloud')
        if not self.executable:
            raise ValueError('gcloud is required for local account storage.')

    def with_quota_project(self, quota_project_id):
        return GcloudToken(quota_project_id)

    def refresh(self, request):
        result = subprocess.run([self.executable, 'auth', 'print-access-token'],
                                capture_output=True, text=True, timeout=30)
        if result.returncode or not result.stdout.strip():
            raise RefreshError('Local cloud credentials are unavailable. Run gcloud auth login and retry.')
        self.token = result.stdout.strip()
        # Refresh frequently; gcloud manages its own token cache and renewal.
        self.expiry = datetime.now(timezone.utc).replace(tzinfo=None)+timedelta(minutes=5)


class LocalGcloudCredential(Base):
    def __init__(self, project_id):
        self.credential = GcloudToken(project_id)

    def get_credential(self):
        return self.credential
