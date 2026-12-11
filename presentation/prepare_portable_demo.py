"""Prepare an independent local copy of the tracked team app and its public example."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "apps/commentmas"))
from filter_comments import digest, write_json


def portable_translation(authored, portable, translation):
    if {**authored, "source_fingerprint": portable["source_fingerprint"]} != portable:
        raise ValueError("The two walkthroughs differ beyond their analysis fingerprint.")
    if translation["source_sha256"] not in (digest(authored), digest(portable)):
        raise ValueError("The translation does not belong to either walkthrough.")
    return {**translation, "source_sha256": digest(portable)}


def prepare(destination):
    destination = destination.resolve()
    if destination.exists():
        raise FileExistsError(f"Choose a new folder. {destination} already exists.")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent) as tmp:
        archive = Path(tmp) / "source.tar"
        app = Path(tmp) / "app"
        subprocess.run(["git", "archive", "--format=tar", "-o", str(archive),
                        "HEAD:apps/commentmas"], cwd=REPO, check=True)
        with tarfile.open(archive) as source:
            source.extractall(app, filter="data")

        authored = app / "examples/four-day-week.json"
        portable = app / "examples/sample-analysis/04_web/example_journey.json"
        korean = app / "examples/locales/four-day-week.ko.json"
        translation = portable_translation(
            json.loads(authored.read_text(encoding="utf-8")),
            json.loads(portable.read_text(encoding="utf-8")),
            json.loads(korean.read_text(encoding="utf-8")),
        )
        shutil.copyfile(portable, authored)
        write_json(korean, translation)
        subprocess.run([sys.executable, "scripts/setup_example.py"], cwd=app, check=True,
                       stdout=subprocess.DEVNULL)
        app.rename(destination)
    print(f"Portable demo ready at {destination}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="New directory for the runnable app")
    prepare(parser.parse_args().destination)
