"""The card types a learner may go without."""

from http import HTTPStatus

from .api_response import AppBug

# `OPTIONAL_CARD_TYPES` in `packages/anki/src/card-types.ts`.
OPTIONAL_CARD_TYPES = ("Writing", "Listening")


def refuse_required_card_types(card_types: list[str]) -> None:
    required = [name for name in card_types if name not in OPTIONAL_CARD_TYPES]
    if required:
        raise AppBug(HTTPStatus.BAD_REQUEST, f"Not optional card types: {', '.join(required)}")
