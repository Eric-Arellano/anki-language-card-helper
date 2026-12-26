"""The add-on, when Anki loads this folder. This checkout's sandbox and tests import it too."""

import sys

# Anki sets `mw` before it loads add-ons, and nothing else does. So the sandbox and the tests can
# import this package without starting Qt.
if getattr(sys.modules.get("aqt"), "mw", None) is not None:
    from .gui import menus

    menus.add_to_anki()
