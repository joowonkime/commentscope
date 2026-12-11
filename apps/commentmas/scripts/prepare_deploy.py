"""Stage only source analysis and public presentation data, excluding user records."""
import shutil
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
source = root/'data/processed/BAHKmi4F1L8_20261026-144540'
destination = root/'deploy-data'
files = ['01_filter/filtered.json', '02_group/groups.json', '03_agents/agents.json',
         '04_web/catalog.json']
for name in files:
    target = destination/name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source/name, target)
example = source/'04_web/example_journey.json'
if not example.exists():
    example = root/'examples/four-day-week.json'
if example.exists():
    shutil.copyfile(example, destination/'04_web/example_journey.json')
korean_example = source/'04_web/example_journey.ko.json'
if not korean_example.exists():
    korean_example = root/'examples/locales/four-day-week.ko.json'
if korean_example.exists():
    shutil.copyfile(korean_example, destination/'04_web/example_journey.ko.json')
keywords = source/'04_web/keywords.json'
if keywords.exists():
    shutil.copyfile(keywords, destination/'04_web/keywords.json')
grouped = json.loads((source/'02_group/groups.json').read_text())
comments = [c for group in grouped['groups'] for c in group['comments']]+grouped['other_opinions']['comments']
keys = {hashlib.sha256(json.dumps(['en', c['text']], sort_keys=True, ensure_ascii=False).encode()).hexdigest() for c in comments}
translations = json.loads((source/'04_web/translations.json').read_text())
(destination/'04_web/translations.json').write_text(json.dumps({k: v for k, v in translations.items() if k in keys}, ensure_ascii=False))
print('Deployment analysis staged with the curated example when available; private runtime records are excluded.')
