import os
import re
import signal
import subprocess
import sys
from pathlib import Path

import pytest


@pytest.mark.skipif(sys.platform == "win32", reason="Windows ends the process without a SIGTERM")
def test_main_removes_the_collection_when_stopped(tmp_path: Path) -> None:
    process = subprocess.Popen(
        [sys.executable, "-m", "hebrew_editor_dev.sandbox"],
        env={**os.environ, "TMPDIR": str(tmp_path)},
        stdout=subprocess.PIPE,
        text=True,
    )
    try:
        assert process.stdout is not None
        assert re.fullmatch(r"http://127\.0\.0\.1:\d+\n", process.stdout.readline())
        forvo_downloads = Path(process.stdout.readline().rstrip("\n"))
        assert forvo_downloads.parent == tmp_path
        # The collection's folder, and the Forvo folder.
        assert len(list(tmp_path.iterdir())) == 2

        process.send_signal(signal.SIGTERM)

        assert process.wait(timeout=10) == 0
        assert list(tmp_path.iterdir()) == []
    finally:
        process.kill()


def test_main_reports_a_missing_scenario_in_one_line() -> None:
    result = subprocess.run(
        [sys.executable, "-m", "hebrew_editor_dev.sandbox", "missing"],
        capture_output=True,
        text=True,
        timeout=30,
    )

    assert result.returncode == 2
    assert result.stdout == ""
    assert result.stderr.endswith("sandbox: error: tests/scenarios/ has no scenario missing\n")
    assert "Traceback" not in result.stderr
