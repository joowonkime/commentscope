"""Inspect or enable email/password accounts for an existing Firebase project.

Only the requested email sign-in fields and missing loopback domains are changed.
Existing providers, users, database records and authorized domains are preserved.
"""
import argparse
import json
import subprocess
import urllib.parse
import urllib.request


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--project', required=True)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    result = subprocess.run(['gcloud', 'auth', 'print-access-token'], capture_output=True, text=True, timeout=30)
    if result.returncode or not result.stdout.strip():
        raise SystemExit('Google Cloud login is unavailable. Run gcloud auth login first.')
    headers = {'Authorization': 'Bearer '+result.stdout.strip(), 'Content-Type': 'application/json', 'x-goog-user-project': args.project}
    url = 'https://identitytoolkit.googleapis.com/admin/v2/projects/'+args.project+'/config'
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as response:
        config = json.load(response)
    if args.apply:
        domains = list(dict.fromkeys(config.get('authorizedDomains', [])+['localhost', '127.0.0.1']))
        body = {'signIn': {'email': {'enabled': True, 'passwordRequired': True}}, 'authorizedDomains': domains}
        mask = urllib.parse.urlencode({'updateMask': 'signIn.email.enabled,signIn.email.passwordRequired,authorizedDomains'})
        request = urllib.request.Request(url+'?'+mask, method='PATCH', headers=headers, data=json.dumps(body).encode())
        with urllib.request.urlopen(request, timeout=30) as response:
            config = json.load(response)
    email = config.get('signIn', {}).get('email', {})
    print('Email/password sign-in enabled:', email.get('enabled', False) and email.get('passwordRequired', False))
    print('Localhost authorized:', 'localhost' in config.get('authorizedDomains', []))


if __name__ == '__main__':
    main()
