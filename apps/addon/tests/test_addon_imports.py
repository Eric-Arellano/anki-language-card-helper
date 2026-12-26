import ast

from hebrew_editor_dev.install import PACKAGE


# AnkiWeb installs an add-on in a folder named for its number, not `hebrew_editor`. So an import by
# the package's name works from this checkout and fails for every learner. Ruff's `banned-api`
# can't check this, since it bans the relative import too. `hebrew_editor_dev` never
# ships, so importing it fails for them too.
def test_the_addon_imports_its_own_modules_relatively() -> None:
    by_name = [
        f"{path.relative_to(PACKAGE)}:{node.lineno}"
        for path in sorted(PACKAGE.rglob("*.py"))
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8")))
        if isinstance(node, ast.Import | ast.ImportFrom)
        and any(
            name.split(".")[0] in {PACKAGE.name, "hebrew_editor_dev"}
            for name in _imported_by_name(node)
        )
    ]
    assert by_name == [], "ship only relative imports, as in `from . import ankiconnect`"


def _imported_by_name(node: ast.Import | ast.ImportFrom) -> list[str]:
    if isinstance(node, ast.Import):
        return [alias.name for alias in node.names]
    return [node.module] if node.level == 0 and node.module is not None else []
