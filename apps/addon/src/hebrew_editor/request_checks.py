"""Checks that more than one module makes of the page's requests."""

from http import HTTPStatus
from typing import TypeGuard

from .api_response import AppBug
from .note_type import FIELD_NAMES


def is_text_by_name(fields: object) -> TypeGuard[dict[str, str]]:
    # JSON's keys are always strings.
    return isinstance(fields, dict) and all(isinstance(text, str) for text in fields.values())


def is_list_of_text(value: object) -> TypeGuard[list[str]]:
    return isinstance(value, list) and all(isinstance(text, str) for text in value)


def is_number(value: object) -> TypeGuard[float]:
    # Python counts a bool as an int.
    return isinstance(value, int | float) and not isinstance(value, bool)


def refuse_unknown_fields(fields: dict[str, str]) -> None:
    unknown = [name for name in fields if name not in FIELD_NAMES]
    if unknown:
        raise AppBug(HTTPStatus.BAD_REQUEST, f"Unknown fields: {', '.join(unknown)}")
