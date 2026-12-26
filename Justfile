# Python only: TypeScript runs through the pnpm scripts in `package.json`. The recipes run in
# `apps/addon/`, from anywhere in the repo.

set working-directory := "apps/addon"

# uv uses apps/addon/.venv whatever virtualenv the shell has active, and warns about the one it
# ignores.
export VIRTUAL_ENV := ""

# Holds ANTHROPIC_API_KEY. Only the recipes that need the key load it, and uv refuses a missing file.
env_file := if path_exists(justfile_directory() / ".env") == "true" { "--env-file ../../.env" } else { "" }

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

# Run the tests. Arguments go to pytest, as in `just test -k notes_info -x`.
test *args:
    uv run pytest {{ args }}

# With `-m`, because macOS has Anki open a script named on the command line as a file to import.
# Open a second Anki with this checkout's add-on and last `pnpm build`. Its Claude is real, and billed.
sandbox-anki:
    uv run {{ env_file }} python -m hebrew_editor_dev.dev_anki

# The same Anki, with the editor hot-reloading from a dev server of its own.
sandbox-anki-dev:
    uv run {{ env_file }} python -m hebrew_editor_dev.dev_anki --dev-server

# The editor and the dictionary index, which the add-on is copied with.
_build:
    pnpm --dir ../.. install --frozen-lockfile
    pnpm --dir ../.. build
    pnpm --dir ../.. build-index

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
anki-screens:
    uv run anki-screens

# Rewrite starter-deck/Hebrew.apkg with the templates and Styling `pnpm snapshot-note-type` recorded.
rebuild-starter-deck:
    uv run rebuild-starter-deck
