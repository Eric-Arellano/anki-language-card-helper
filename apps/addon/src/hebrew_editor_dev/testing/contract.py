"""Asks the add-on what the page asks it, as the cases in `tests/contract/` do."""

import json
from collections.abc import Callable
from typing import Any

from hebrew_editor.api_response import ApiResponse
from hebrew_editor_dev.paths import CONTRACTS

# The `ask` fixture, which takes a method, path and body.
type Ask = Callable[[str, str, bytes], ApiResponse]


def load_contract(name: str) -> dict[str, Any]:
    return json.loads((CONTRACTS / f"{name}.json").read_text(encoding="utf-8"))
