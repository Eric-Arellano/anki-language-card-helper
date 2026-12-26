import ast
from collections.abc import Iterator

from hebrew_editor_dev.install import PACKAGE


# AnkiWeb installs an add-on in a folder named for its number, not `hebrew_editor`. So an import by
# the package's name works from this checkout and fails for every learner. Ruff's `banned-api`
# can't check this, since it bans the relative import too. `hebrew_editor_dev` never
# ships, so importing it fails for them too.
def test_the_addon_imports_its_own_modules_relatively() -> None:
    by_name = [
        where
        for where, package in _imports_by_name()
        if package in {PACKAGE.name, "hebrew_editor_dev"}
    ]
    assert by_name == [], "ship only relative imports, as in `from . import ankiconnect`"


# Everything else then runs without Qt, as the sandbox does.
def test_only_gui_imports_aqt() -> None:
    outside_gui = [
        where
        for where, package in _imports_by_name()
        if package == "aqt" and not where.startswith("gui/")
    ]
    assert outside_gui == [], "move what needs Anki's app into `gui/`"


def _imports_by_name() -> Iterator[tuple[str, str]]:
    """Where each import that isn't relative is, and the top-level package it names."""
    for path in sorted(PACKAGE.rglob("*.py")):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if isinstance(node, ast.Import | ast.ImportFrom):
                where = f"{path.relative_to(PACKAGE).as_posix()}:{node.lineno}"
                for name in _imported_by_name(node):
                    yield where, name.split(".")[0]


def _imported_by_name(node: ast.Import | ast.ImportFrom) -> list[str]:
    if isinstance(node, ast.Import):
        return [alias.name for alias in node.names]
    return [node.module] if node.level == 0 and node.module is not None else []
