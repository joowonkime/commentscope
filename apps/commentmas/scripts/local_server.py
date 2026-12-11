"""Keep the local account server alive with the current macOS user's launchd.

install/start: run now and after login, restarting after unexpected exits.
stop: stop this login session. uninstall: also remove the login startup entry.
"""
import argparse
import os
import plistlib
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LABEL = 'com.review.agents.local'


def prepare_runtime():
    """Launch outside Desktop, where macOS privacy prompts can block background jobs."""
    runtime = Path.home()/'Library/Application Support/ReView Local'
    runtime.mkdir(parents=True, mode=0o700, exist_ok=True)
    marker = runtime/'.source-workspace'
    if marker.exists() and marker.read_text() != str(ROOT):
        raise SystemExit('This local server belongs to another workspace.')
    marker.write_text(str(ROOT))
    for source in ROOT.glob('*.py'):
        shutil.copy2(source, runtime/source.name)
    if (ROOT/'.env').exists():
        shutil.copy2(ROOT/'.env', runtime/'.env')
        (runtime/'.env').chmod(0o600)
    if not (runtime/'.venv').exists():
        shutil.copytree(ROOT/'.venv', runtime/'.venv', symlinks=True,
                        ignore=shutil.ignore_patterns('__pycache__', '*.pyc'))
    shutil.copytree(ROOT/'frontend/dist', runtime/'frontend/dist', dirs_exist_ok=True)
    for relative in ('examples/four-day-week.json', 'examples/locales/four-day-week.ko.json'):
        target = runtime/relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT/relative, target)
    # Only public source/presentation artifacts are copied, never local personal rooms.
    analysis = Path('data/processed/BAHKmi4F1L8_20261026-144540')
    for relative in ('01_filter/filtered.json', '02_group/groups.json', '03_agents/agents.json',
                     '04_web/catalog.json', '04_web/translations.json', '04_web/example_journey.json', '04_web/example_journey.ko.json', '04_web/keywords.json'):
        source = ROOT/analysis/relative
        if source.exists():
            target = runtime/analysis/relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)
    return runtime


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=('install', 'start', 'restart', 'stop', 'status', 'uninstall'))
    parser.add_argument('--project', default='review-agents-20261124')
    args = parser.parse_args()
    domain = f'gui/{os.getuid()}'
    service = domain+'/'+LABEL
    path = Path.home()/'Library/LaunchAgents'/f'{LABEL}.plist'

    def launch(*arguments):
        return subprocess.run(['/bin/launchctl', *arguments], capture_output=True, text=True)

    if args.action == 'status':
        result = launch('print', service)
        if result.returncode:
            print('Local server is not registered.');return
        for line in result.stdout.splitlines():
            if line.strip().startswith(('state =', 'pid =', 'last exit code =')):
                print(line.strip())
        print('http://127.0.0.1:8000');return
    if args.action in ('stop', 'restart', 'uninstall'):
        launch('bootout', service)
    if args.action == 'uninstall':
        path.unlink(missing_ok=True);print('Local server startup removed.');return
    if args.action == 'stop':
        print('Local server stopped.');return
    if args.action in ('install', 'start', 'restart'):
        runtime = prepare_runtime()
        run = runtime/'logs'
        run.mkdir(mode=0o700, exist_ok=True)
        path.parent.mkdir(parents=True, exist_ok=True)
        config = {'Label': LABEL,
                  'ProgramArguments': [str(runtime/'.venv/bin/python'), '-u', str(runtime/'web_server.py'), '--gcloud-auth'],
                  'WorkingDirectory': str(runtime), 'RunAtLoad': True, 'KeepAlive': True,
                  'ThrottleInterval': 10, 'ProcessType': 'Background',
                  'EnvironmentVariables': {'PATH': '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin', 'FIREBASE_PROJECT_ID': args.project,
                                           'RUNTIME_DIR': str(runtime/'account-cache')},
                  'StandardOutPath': str(run/'server.log'), 'StandardErrorPath': str(run/'server-error.log')}
        path.write_bytes(plistlib.dumps(config))
        if launch('print', service).returncode == 0:
            print('Local server is already supervised.');return
        result = launch('bootstrap', domain, str(path))
        if result.returncode:
            raise SystemExit('Could not register the local server: '+result.stderr.strip())
        print('Local server registered with automatic restart and login startup.')
        print('http://127.0.0.1:8000')


if __name__ == '__main__':
    main()
