# ruff: noqa
"""TEMPORARY: starts and quits the tests' Anki many times, to find why Python crashes as it exits."""

import collections, concurrent.futures, os, subprocess, sys, time

VARIANTS = ["today", "exec", "delete", "exec-delete"]
SECONDS = int(sys.argv[1])
WORKERS = int(sys.argv[2])
deadline = time.monotonic() + SECONDS
TEST = ["tests/gui/test_window.py", "-q", "-k", "closed_window_answers or top_bar_link_opens"]


def once(i):
    variant = VARIANTS[i % len(VARIANTS)]
    if time.monotonic() > deadline:
        return variant, None, ""
    run = subprocess.run(
        [sys.executable, "-X", "faulthandler", "-m", "pytest", *TEST],
        env={**os.environ, "TEARDOWN": variant},
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    return variant, run.returncode, run.stdout[-1500:] + run.stderr[-5000:]


counts = collections.Counter()
shown = collections.Counter()
with concurrent.futures.ThreadPoolExecutor(WORKERS) as pool:
    for variant, code, output in pool.map(once, range(5000)):
        if code is None:
            continue
        counts[variant, code] += 1
        if code and shown[variant] < 4:
            shown[variant] += 1
            print(f"=== {variant} exited {code:#x}\n{output}", flush=True)
for key, count in sorted(counts.items()):
    print("RESULT", key, count)
