# Python only: TypeScript runs through the pnpm scripts in `package.json`. The recipes run in
# `apps/addon/`, from anywhere in the repo.

set working-directory := "apps/addon"

# uv uses apps/addon/.venv whatever virtualenv the shell has active, and warns about the one it
# ignores.
export VIRTUAL_ENV := ""

# Holds ANTHROPIC_API_KEY. Only the recipes that need the key load it, and uv refuses a missing file.
env_file := if path_exists(justfile_directory() / ".env") == "true" { "--env-file ../../.env" } else { "" }

dictionary := justfile_directory() / "data" / "kaikki.org-dictionary-Hebrew.jsonl"

# List the recipes.
default:
    @just --list --unsorted

# Install the Python project and its dev tools into apps/addon/.venv.
sync:
    uv sync

# Lint, and check formatting.
lint:
    uv run ruff check
    uv run ruff format --check

# Format, and apply every fix ruff can make.
fmt:
    uv run ruff format
    uv run ruff check --fix

# Typecheck.
check:
    uv run ty check

# The built editor, which the add-on is copied with. Built each time, so nothing runs on a stale one.
_editor:
    pnpm --dir ../.. build

# For the sandbox, which also opens without a dictionary.
_index-if-downloaded:
    {{ if path_exists(dictionary) == "true" { "pnpm --dir ../.. build-index" } else { "" } }}

# Run the tests. Arguments go to pytest, as in `just test -k notes_info -x`.
[positional-arguments]
test *args: _editor
    uv run pytest "$@"

# With `-m`, because macOS has Anki open a script named on the command line as a file to import.
# Open a second Anki with this checkout's add-on. Its Claude is real, and billed.
sandbox-anki: _editor _index-if-downloaded
    uv run {{ env_file }} python -m hebrew_editor_dev.dev_anki

# The same Anki, with the editor hot-reloading from a dev server of its own.
sandbox-anki-dev: _index-if-downloaded
    pnpm --dir ../.. install
    uv run {{ env_file }} python -m hebrew_editor_dev.dev_anki --dev-server

# The index first, since it fails at once when the dictionary isn't downloaded.
_build:
    pnpm --dir ../.. install --frozen-lockfile
    pnpm --dir ../.. build-index
    pnpm --dir ../.. build

# Build this checkout's add-on, and copy it into my real Anki.
install-addon: _build
    uv run {{ env_file }} install-addon

# Build everything a learner installs into apps/addon/dist/hebrew-card-helper.ankiaddon.
package version="dev": _build
    uv run package-addon "{{ version }}"

# Upload the dictionary in data/ to the GitHub Release that CI takes it from. The README says when.
upload-dictionary:
    uv run upload-dictionary

# Rewrite the site's pictures of Anki's own windows, from Anki desktop on a scratch folder.
anki-screens: _editor
    uv run anki-screens

