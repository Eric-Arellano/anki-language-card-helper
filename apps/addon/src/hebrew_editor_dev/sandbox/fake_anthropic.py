"""Stands in for Anthropic in the add-on's tests: a server on this machine, so what they check is
what was really sent.
The sandbox's own server replays recorded replies instead.
"""

from collections.abc import Generator
from contextlib import contextmanager
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread


@dataclass(frozen=True)
class ReceivedRequest:
    method: str
    path: str
    # By lowercase name.
    headers: dict[str, str]
    body: bytes


@dataclass
class FakeAnthropic:
    """What it answers every request with, and the requests it got."""

    origin: str
    status: int = 200
    headers: dict[str, str] = field(default_factory=dict)
    content: bytes = b""
    requests: list[ReceivedRequest] = field(default_factory=list)


@contextmanager
def fake_anthropic() -> Generator[FakeAnthropic]:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            headers = {name.lower(): value for name, value in self.headers.items()}
            body = self.rfile.read(int(headers.get("content-length", 0)))
            fake.requests.append(ReceivedRequest(self.command, self.path, headers, body))
            self.send_response(fake.status)
            for name, value in fake.headers.items():
                self.send_header(name, value)
            self.send_header("content-length", str(len(fake.content)))
            self.end_headers()
            self.wfile.write(fake.content)

        do_POST = do_GET

        def log_message(self, format: str, *args: object) -> None:
            """Print nothing, where Python would print each request."""

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        fake = FakeAnthropic(f"http://127.0.0.1:{server.server_port}")
        # `shutdown` waits for the next poll, which by default is half a second for every test.
        Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True).start()
        yield fake
        server.shutdown()
