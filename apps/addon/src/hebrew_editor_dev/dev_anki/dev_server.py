"""The editor from `vite dev` rather than its last build, for hot reload inside Anki."""

import socket
import subprocess
import sys
import time
from collections.abc import Generator
from contextlib import contextmanager
from typing import Any

from hebrew_editor_dev.dev_anki.data_folder import ADDON_FOLDER
from hebrew_editor_dev.paths import EDITOR

HOST = "127.0.0.1"
VITE = EDITOR / "node_modules" / ".bin" / "vite"


@contextmanager
def dev_server() -> Generator[str]:
    """Runs `vite dev`, and yields its URL once it listens."""
    if not VITE.is_file():
        raise FileNotFoundError("Vite isn't installed yet. Run `pnpm install` first.")
    port = _free_port()
    # Strict, because Vite would otherwise move to another port when this one is taken, and the
    # window would give the bridge to whatever took it.
    process = subprocess.Popen([VITE, "dev", "--port", str(port), "--strictPort"], cwd=EDITOR)
    try:
        while not _listens(port):
            if process.poll() is not None:
                raise ChildProcessError("Vite stopped before it started serving.")
            time.sleep(0.1)
        yield f"http://{HOST}:{port}/"
    finally:
        process.terminate()
        process.wait()


def load_editor_from(url: str) -> None:
    """Have the installed add-on's window load `url`, and refuse the built editor instead. Anki
    must have loaded its add-ons."""
    from aqt.qt import QUrl

    window: Any = sys.modules[f"{ADDON_FOLDER}.gui.window"]
    window.editor_url = lambda: QUrl(url)


def _free_port() -> int:
    with socket.socket() as probe:
        probe.bind((HOST, 0))
        return probe.getsockname()[1]


def _listens(port: int) -> bool:
    with socket.socket() as probe:
        return probe.connect_ex((HOST, port)) == 0
