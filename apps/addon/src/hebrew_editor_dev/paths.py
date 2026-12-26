"""Where this checkout keeps what the tools and the tests read."""

from pathlib import Path

from hebrew_editor.dictionary import INDEX_FILENAME

# From src/hebrew_editor_dev/ up to the repo, which an editable install leaves in place.
REPO_ROOT = Path(__file__).resolve().parents[4]

STARTER_DECK = REPO_ROOT / "starter-deck" / "Hebrew.apkg"
EDITOR = REPO_ROOT / "apps" / "editor"
EDITOR_BUILD = EDITOR / "build"
# As `pnpm build-index` leaves it.
DICTIONARY_INDEX = REPO_ROOT / "data" / INDEX_FILENAME

CONTRACTS = REPO_ROOT / "tests" / "contract"
SCENARIOS = REPO_ROOT / "tests" / "scenarios"

ANKI_FIXTURES = REPO_ROOT / "tests" / "fixtures" / "anki"
CLAUDE_FIXTURES = REPO_ROOT / "tests" / "fixtures" / "claude"
DICTIONARY_FIXTURE = REPO_ROOT / "tests" / "fixtures" / "kaikki" / "hebrew.jsonl"
# A picture for each a fixture note names, under that name, and a tone for every recording. Its
# README says where each picture comes from.
MEDIA_FIXTURES = REPO_ROOT / "tests" / "fixtures" / "media"
TONE = MEDIA_FIXTURES / "tone.mp3"
