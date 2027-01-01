import argparse
import signal
from pathlib import Path

from hebrew_editor.claude import anthropic_api
from hebrew_editor_dev.sandbox.sandbox import Sandbox
from hebrew_editor_dev.sandbox.server import SandboxServer


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="sandbox",
        description="A sandbox Anki on 127.0.0.1, which answers the editor's page as the add-on "
        "does.",
    )
    parser.add_argument("scenario", nargs="?", help="a scenario in tests/scenarios/, without .json")
    parser.add_argument("--port", type=int, default=0, help="the port, or 0 for a free one")
    parser.add_argument(
        "--dictionary-index", type=Path, help="the index the page's words are looked up in"
    )
    parser.add_argument(
        "--editor-build", type=Path, help="the built page's folder, to serve beside the answers"
    )
    args = parser.parse_args()

    # Whatever started the sandbox stops it with SIGTERM, whose default skips the cleanup below and
    # leaves the collection's folder behind.
    signal.signal(signal.SIGTERM, signal.default_int_handler)
    try:
        sandbox = Sandbox(args.scenario, dictionary_index=args.dictionary_index)
    # A scenario that doesn't exist, or names a fixture that doesn't, is a mistake in the command
    # or the scenario, not in the sandbox, so it gets a line rather than a traceback.
    except (ValueError, OSError) as error:
        parser.error(str(error))
    with sandbox, SandboxServer(sandbox, args.port, editor_build=args.editor_build) as server:
        # So the add-on's pass-through gets the scenario's replies, and never reaches Anthropic.
        anthropic_api.ORIGIN = server.url
        # The first line out is the URL and the second the Forvo folder, for whatever started the
        # sandbox to read.
        print(server.url, flush=True)
        print(sandbox.forvo_downloads, flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            # Ctrl-C reaches the sandbox, and `pnpm sandbox` then sends SIGTERM too, which must not
            # cut the cleanup short.
            signal.signal(signal.SIGINT, signal.SIG_IGN)
            signal.signal(signal.SIGTERM, signal.SIG_IGN)


if __name__ == "__main__":
    main()
