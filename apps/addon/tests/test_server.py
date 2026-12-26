import json
import os
import re
import signal
import subprocess
import sys
import threading
import urllib.error
import urllib.request
from collections.abc import Generator, Iterator
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import quote

import pytest
from anki.collection import Collection
from anki.notes import NoteId

from hebrew_editor import anthropic_api
from hebrew_editor.claude_key import claude_access
from hebrew_editor.sandbox.claude import CLAUDE_FIXTURES, NOTHING_QUEUED
from hebrew_editor.sandbox.collection import REPO_ROOT, TONE, picture_fixtures, seed_notes
from hebrew_editor.sandbox.server import (
    ACTIONS,
    SCENARIOS,
    STARTER_DECK_ALONE,
    Sandbox,
    SandboxServer,
    answer,
    load_scenario,
)

BAYIT_QUERY = '"note:Hebrew" "Word:*בית*"'
LALECHET_DOWNLOADS = ["pronunciation_he_הלך.mp3", "pronunciation_he_ללכת.mp3"]


def ankiconnect_request(action: str, **params: object) -> bytes:
    return json.dumps({"action": action, "version": 6, "params": params}).encode()


def test_actions_are_the_apps_allowlist() -> None:
    client = (REPO_ROOT / "packages/anki/src/client.ts").read_text(encoding="utf-8")
    match = re.search(r"const resultSchemaByAllowedAction = \{\n(.*?)\n\};", client, re.S)
    assert match is not None

    assert set(ACTIONS) == set(re.findall(r"^  (\w+):", match.group(1), re.M))


def test_answer_performs_an_allowlisted_action(collection: Collection) -> None:
    assert answer(collection, ankiconnect_request("version")) == {"result": 6, "error": None}


def test_answer_reports_a_refusal_as_ankiconnect_does(collection: Collection) -> None:
    assert answer(collection, ankiconnect_request("modelFieldNames", modelName="Hebrew 2")) == {
        "result": None,
        "error": "model was not found: Hebrew 2",
    }


def test_answer_refuses_an_action_off_the_allowlist(collection: Collection) -> None:
    note_ids = list(collection.find_notes(""))

    assert answer(collection, ankiconnect_request("deleteNotes", notes=note_ids)) == {
        "result": None,
        "error": "deleteNotes is not on the allowlist in AGENTS.md",
    }
    assert list(collection.find_notes("")) == note_ids


@pytest.mark.parametrize("source", ["url", "path"])
def test_answer_refuses_store_media_file_from_a_url_or_path_even_beside_data(
    collection: Collection, source: str
) -> None:
    request = ankiconnect_request(
        "storeMediaFile",
        filename="dag.jpg",
        data="ZGFn",
        deleteExisting=False,
        **{source: "dag.jpg"},
    )

    assert answer(collection, request) == {
        "result": None,
        "error": f"storeMediaFile: got an unexpected keyword argument '{source}'",
    }


def test_answer_refuses_another_version_of_ankiconnect(collection: Collection) -> None:
    request = json.dumps({"action": "version", "version": 5}).encode()

    assert answer(collection, request) == {
        "result": None,
        "error": "the sandbox speaks only version 6 of AnkiConnect",
    }


@pytest.mark.parametrize("scenario", sorted(path.stem for path in SCENARIOS.glob("*.json")))
def test_load_scenario_loads_each_scenario_in_the_repo(
    collection: Collection, scenario: str
) -> None:
    before = collection_contents(collection)

    loaded = load_scenario(collection, scenario)

    changed = collection_contents(collection) != before
    assert changed or loaded != STARTER_DECK_ALONE


# What a scenario's notes, edits and renames change.
def collection_contents(collection: Collection) -> object:
    return (
        sorted(
            (note_id, collection.get_note(note_id).values())
            for note_id in collection.find_notes("")
        ),
        sorted(deck.name for deck in collection.decks.all_names_and_ids()),
        sorted(
            (note_type["name"], [field["name"] for field in note_type["flds"]])
            for note_type in collection.models.all()
        ),
    )


@pytest.mark.parametrize(
    "entry",
    [
        "suggest-sefer.json",
        {"reply": "suggest-sefer.json"},
        {"status": 200, "reply": "suggest-sefer.json", "after": 1},
        {"status": "200", "reply": "suggest-sefer.json"},
    ],
)
def test_load_scenario_refuses_a_claude_reply_of_another_shape(
    collection: Collection, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, entry: object
) -> None:
    (tmp_path / "odd.json").write_text(json.dumps({"claude": [entry]}), encoding="utf-8")
    monkeypatch.setattr("hebrew_editor.sandbox.server.SCENARIOS", tmp_path)

    with pytest.raises(ValueError, match="a Claude reply"):
        load_scenario(collection, "odd")


@pytest.mark.parametrize(
    ("scenario", "message"),
    [
        (["notes-info-bayit.json"], "scenario odd is not a JSON object"),
        (
            {"note": ["notes-info-bayit.json"], "notes": []},
            r"scenario odd has unknown keys \['note'\]",
        ),
    ],
)
def test_load_scenario_refuses_a_scenario_of_another_shape(
    collection: Collection,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    scenario: object,
    message: str,
) -> None:
    (tmp_path / "odd.json").write_text(json.dumps(scenario), encoding="utf-8")
    monkeypatch.setattr("hebrew_editor.sandbox.server.SCENARIOS", tmp_path)

    with pytest.raises(ValueError, match=message):
        load_scenario(collection, "odd")


def test_load_scenario_refuses_a_path(collection: Collection) -> None:
    with pytest.raises(ValueError, match="lowercase words and dashes"):
        load_scenario(collection, "../scenarios/bayit")


KELEV = 1751686072898


def test_load_scenario_edits_a_note_then_renames_its_field(
    collection: Collection, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    (tmp_path / "edited.json").write_text(
        json.dumps(
            {
                "edit": [{"id": KELEV, "fields": {"Gender": "masculine", "Notes": "barks"}}],
                "rename": {"fields": {"Notes": "Comments"}},
            }
        ),
        encoding="utf-8",
    )
    monkeypatch.setattr("hebrew_editor.sandbox.server.SCENARIOS", tmp_path)

    load_scenario(collection, "edited")

    note = collection.get_note(NoteId(KELEV))
    assert (note["Gender"], note["Comments"], note["Word"]) == ("masculine", "barks", "כלב")


@pytest.mark.parametrize(
    "edit",
    [
        "Gender",
        {"fields": {"Gender": "f"}},
        {"id": str(KELEV), "fields": {"Gender": "f"}},
        {"id": KELEV, "fields": ["Gender", "f"]},
        {"id": KELEV, "fields": {"Gender": 1}},
    ],
)
def test_load_scenario_refuses_an_edit_of_another_shape(
    collection: Collection, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, edit: object
) -> None:
    (tmp_path / "odd.json").write_text(json.dumps({"edit": [edit]}), encoding="utf-8")
    monkeypatch.setattr("hebrew_editor.sandbox.server.SCENARIOS", tmp_path)

    with pytest.raises(ValueError, match="an edit"):
        load_scenario(collection, "odd")


@pytest.mark.parametrize(
    ("edit", "message"),
    [
        ({"id": 1, "fields": {"Gender": "f"}}, "no note 1"),
        ({"id": KELEV, "fields": {"Sex": "f"}}, r"no field \['Sex'\]"),
    ],
)
def test_load_scenario_refuses_to_edit_what_the_collection_lacks(
    collection: Collection,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    edit: object,
    message: str,
) -> None:
    (tmp_path / "odd.json").write_text(json.dumps({"edit": [edit]}), encoding="utf-8")
    monkeypatch.setattr("hebrew_editor.sandbox.server.SCENARIOS", tmp_path)

    with pytest.raises(ValueError, match=message):
        load_scenario(collection, "odd")


@pytest.mark.parametrize(
    "rename",
    [
        ["decks"],
        {"cards": {"Hebrew": "Ivrit"}},
        {"decks": ["Hebrew", "Ivrit"]},
        {"decks": {"Hebrew": 5}},
    ],
)
def test_load_scenario_refuses_a_rename_of_another_shape(
    collection: Collection, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, rename: object
) -> None:
    (tmp_path / "odd.json").write_text(json.dumps({"rename": rename}), encoding="utf-8")
    monkeypatch.setattr("hebrew_editor.sandbox.server.SCENARIOS", tmp_path)

    with pytest.raises(ValueError, match="a rename"):
        load_scenario(collection, "odd")


def test_load_scenario_renames_after_seeding_the_notes(
    collection: Collection, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    (tmp_path / "renamed.json").write_text(
        json.dumps(
            {
                "notes": ["notes-info-bayit.json"],
                "rename": {
                    "decks": {"Hebrew": "Ivrit"},
                    "noteTypes": {"Hebrew": "Ivrit"},
                    "fields": {"Notes": "Comments"},
                },
            }
        ),
        encoding="utf-8",
    )
    monkeypatch.setattr("hebrew_editor.sandbox.server.SCENARIOS", tmp_path)

    load_scenario(collection, "renamed")

    assert len(collection.find_notes('"note:Ivrit" "Word:*בית*"')) == 5
    assert collection.decks.id_for_name("Ivrit") is not None
    assert collection.decks.id_for_name("Hebrew") is None
    note_type = collection.models.by_name("Ivrit")
    assert note_type is not None
    field_names = [field["name"] for field in note_type["flds"]]
    assert "Comments" in field_names
    assert "Notes" not in field_names


@pytest.mark.parametrize(
    ("rename", "message"),
    [
        ({"decks": {"Ivrit": "Hebrew class"}}, "no deck Ivrit"),
        ({"noteTypes": {"Ivrit": "Hebrew vocabulary"}}, "no note type Ivrit"),
        ({"fields": {"Comments": "Notes"}}, "Hebrew has no field Comments"),
    ],
)
def test_load_scenario_refuses_to_rename_what_the_collection_lacks(
    collection: Collection,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    rename: object,
    message: str,
) -> None:
    (tmp_path / "odd.json").write_text(json.dumps({"rename": rename}), encoding="utf-8")
    monkeypatch.setattr("hebrew_editor.sandbox.server.SCENARIOS", tmp_path)

    with pytest.raises(ValueError, match=message):
        load_scenario(collection, "odd")


@pytest.mark.parametrize("filename", ["../pronunciation_he_דג.mp3", 5])
def test_load_scenario_refuses_a_forvo_download_that_is_not_a_file_name(
    collection: Collection, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, filename: object
) -> None:
    (tmp_path / "odd.json").write_text(json.dumps({"forvo": [filename]}), encoding="utf-8")
    monkeypatch.setattr("hebrew_editor.sandbox.server.SCENARIOS", tmp_path)

    with pytest.raises(ValueError, match="a Forvo download is a file name"):
        load_scenario(collection, "odd")


@pytest.mark.parametrize("missing", ["claudeKey", ["claude"], [["dictionaryIndex"]]])
def test_load_scenario_refuses_an_unknown_addon_part(
    collection: Collection, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, missing: object
) -> None:
    (tmp_path / "odd.json").write_text(json.dumps({"missingFromAddon": missing}), encoding="utf-8")
    monkeypatch.setattr("hebrew_editor.sandbox.server.SCENARIOS", tmp_path)

    with pytest.raises(ValueError, match="missingFromAddon lists parts from"):
        load_scenario(collection, "odd")


def test_sandbox_fills_the_forvo_folder_and_a_reset_empties_it() -> None:
    sandbox = Sandbox("forvo-lalechet")
    try:
        assert sorted(path.name for path in sandbox.forvo_downloads.iterdir()) == LALECHET_DOWNLOADS
        for filename in LALECHET_DOWNLOADS:
            assert (sandbox.forvo_downloads / filename).read_bytes() == TONE.read_bytes()

        sandbox.reset("bayit")

        assert list(sandbox.forvo_downloads.iterdir()) == []
    finally:
        sandbox.close()
    assert not sandbox.forvo_downloads.exists()


def test_sandbox_replays_the_scenarios_claude_replies_in_order_then_refuses() -> None:
    sandbox = Sandbox("claude-spend-cap")
    try:
        cap = sandbox.next_claude_reply()
        assert (cap.status, cap.body) == (
            429,
            (CLAUDE_FIXTURES / "spend-cap-reached.json").read_bytes(),
        )
        assert sandbox.next_claude_reply() == NOTHING_QUEUED

        sandbox.reset("claude-spend-cap")

        assert sandbox.next_claude_reply() == cap
    finally:
        sandbox.close()


def test_sandbox_reset_discards_a_note_added_since() -> None:
    sandbox = Sandbox()
    try:
        answer(
            sandbox.collection,
            ankiconnect_request(
                "addNote",
                note={"deckName": "Hebrew", "modelName": "Hebrew", "fields": {"Word": "דג"}},
            ),
        )
        assert len(sandbox.collection.find_notes('"Word:דג"')) == 1

        sandbox.reset()

        assert sandbox.collection.find_notes('"Word:דג"') == []
    finally:
        sandbox.close()


def test_sandbox_reset_keeps_the_sandbox_as_it_was_when_a_scenario_fails() -> None:
    sandbox = Sandbox("forvo-lalechet")
    try:
        seed_notes(sandbox.collection, "notes-info-bayit.json")

        with pytest.raises(ValueError, match="tests/scenarios/ has no scenario missing"):
            sandbox.reset("missing")

        assert len(sandbox.collection.find_notes(BAYIT_QUERY)) == 5
        assert sorted(path.name for path in sandbox.forvo_downloads.iterdir()) == LALECHET_DOWNLOADS
    finally:
        sandbox.close()


@contextmanager
def serving(server: SandboxServer) -> Generator[str]:
    """Serves at the URL it gives, then closes the server and its sandbox."""
    # `shutdown` waits for the next poll, which by default is half a second for every test.
    thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01})
    thread.start()
    yield server.url
    server.shutdown()
    thread.join()
    server.server_close()
    server.sandbox.close()


@pytest.fixture
def sandbox_url(dictionary_index: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[str]:
    server = SandboxServer(Sandbox(dictionary_index=dictionary_index))
    # As the sandbox's own `main` does.
    monkeypatch.setattr(anthropic_api, "ORIGIN", server.url)
    with serving(server) as url:
        yield url


def post(url: str, body: bytes) -> tuple[int, object]:
    status, _, reply = post_with_headers(url, body)
    return status, reply


def post_with_headers(url: str, body: bytes) -> tuple[int, dict[str, str], object]:
    request = urllib.request.Request(url, data=body, method="POST")
    try:
        with urllib.request.urlopen(request) as response:
            return response.status, dict(response.headers), json.load(response)
    except urllib.error.HTTPError as error:
        return error.code, dict(error.headers), json.load(error)


def test_server_answers_ankiconnect(sandbox_url: str) -> None:
    assert post(sandbox_url + "/", ankiconnect_request("findNotes", query=BAYIT_QUERY)) == (
        200,
        {"result": [], "error": None},
    )


def test_server_resets_to_a_scenario(sandbox_url: str) -> None:
    assert post(sandbox_url + "/sandbox/reset", b'{"scenario": "bayit"}') == (
        200,
        {"scenario": "bayit"},
    )

    status, reply = post(sandbox_url + "/", ankiconnect_request("findNotes", query=BAYIT_QUERY))
    assert status == 200
    assert isinstance(reply, dict)
    assert len(reply["result"]) == 5


def test_server_resets_to_the_starter_deck_alone(sandbox_url: str) -> None:
    post(sandbox_url + "/sandbox/reset", b'{"scenario": "bayit"}')

    assert post(sandbox_url + "/sandbox/reset", b'{"scenario": null}') == (200, {"scenario": None})

    assert post(sandbox_url + "/", ankiconnect_request("findNotes", query=BAYIT_QUERY)) == (
        200,
        {"result": [], "error": None},
    )


def test_server_replays_claude_where_the_sdk_asks_and_forbids_a_retry(sandbox_url: str) -> None:
    post(sandbox_url + "/sandbox/reset", b'{"scenario": "claude-spend-cap"}')

    status, headers, reply = post_with_headers(sandbox_url + "/v1/messages?beta=true", b"{}")

    assert status == 429
    assert headers["x-should-retry"] == "false"
    assert reply == json.loads(
        (CLAUDE_FIXTURES / "spend-cap-reached.json").read_text(encoding="utf-8")
    )


def test_server_answers_claude_with_an_error_once_nothing_is_queued(sandbox_url: str) -> None:
    assert post(sandbox_url + "/v1/messages?beta=true", b"{}") == (
        400,
        json.loads(NOTHING_QUEUED.body),
    )


def test_server_refuses_a_reset_to_a_missing_scenario(sandbox_url: str) -> None:
    assert post(sandbox_url + "/sandbox/reset", b'{"scenario": "missing"}') == (
        400,
        {"error": "tests/scenarios/ has no scenario missing"},
    )


def test_server_refuses_a_reset_to_a_scenario_that_is_not_a_name(sandbox_url: str) -> None:
    assert post(sandbox_url + "/sandbox/reset", b'{"scenario": 5}') == (
        400,
        {"error": "scenario must be a name, or null for the starter deck alone"},
    )


def test_server_adds_a_note_for_the_page(sandbox_url: str) -> None:
    status, note = post(
        sandbox_url + "/api/anki/notes",
        json.dumps({"fields": {"Word": "דג"}, "allowDuplicate": False}).encode(),
    )

    assert status == 200
    assert isinstance(note, dict)
    assert post(sandbox_url + "/", ankiconnect_request("findNotes", query="Word:דג")) == (
        200,
        {"result": [note["noteId"]], "error": None},
    )


def test_server_tells_the_page_why_it_refused(sandbox_url: str) -> None:
    assert post(sandbox_url + "/api/anki/read", b'{"action": "deleteNotes"}') == (
        403,
        {"message": "deleteNotes is not a read this app may ask Anki for"},
    )


def test_server_tells_the_page_when_an_answer_fails(
    sandbox_url: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(_index: Path, _query: object) -> object:
        raise OSError

    monkeypatch.setattr("hebrew_editor.dictionary.query_entries", fail)

    assert post(sandbox_url + "/api/dictionary/entries", b"{}") == (
        500,
        {"message": "Internal Error"},
    )


def test_server_looks_a_word_up_for_the_page(sandbox_url: str) -> None:
    status, reply = post(
        sandbox_url + "/api/dictionary/entries", '{"lookupKeys": ["ספר"]}'.encode()
    )

    assert status == 200
    assert isinstance(reply, dict)
    assert reply["rows"] != []


def test_server_sends_the_page_a_forvo_download(sandbox_url: str) -> None:
    post(sandbox_url + "/sandbox/reset", b'{"scenario": "forvo-lalechet"}')
    [filename, _] = LALECHET_DOWNLOADS

    assert get(f"{sandbox_url}/api/forvo/downloads/file?filename={quote(filename)}") == (
        200,
        "audio/mpeg",
        TONE.read_bytes(),
    )


def test_server_replays_claude_through_the_addons_pass_through(sandbox_url: str) -> None:
    post(sandbox_url + "/sandbox/reset", b'{"scenario": "claude-suggest-sefer"}')
    contract = REPO_ROOT / "tests" / "contract" / "claude-pass-through.json"
    asked = json.loads(contract.read_text(encoding="utf-8"))["request"]
    request = urllib.request.Request(
        sandbox_url + "/api/claude/v1/messages",
        data=json.dumps(asked["body"]).encode(),
        headers=asked["headers"],
    )

    with urllib.request.urlopen(request) as response:
        assert response.read() == (CLAUDE_FIXTURES / "suggest-sefer.json").read_bytes()


def test_sandbox_has_a_claude_key_unless_the_scenario_leaves_it_out() -> None:
    sandbox = Sandbox()
    try:
        assert claude_access(sandbox.addon_files.user_files) == {"kind": "ready"}

        sandbox.reset("no-claude-key")

        assert claude_access(sandbox.addon_files.user_files) == {"kind": "noKey"}
    finally:
        sandbox.close()


def test_sandbox_has_its_dictionary_index_unless_the_scenario_leaves_it_out(
    dictionary_index: Path,
) -> None:
    sandbox = Sandbox("no-dictionary-index", dictionary_index=dictionary_index)
    try:
        assert not sandbox.addon_files.dictionary_index.exists()

        sandbox.reset()

        assert sandbox.addon_files.dictionary_index == dictionary_index
    finally:
        sandbox.close()


@pytest.fixture
def editor_build_url(tmp_path: Path) -> Iterator[str]:
    """The sandbox serving a page of two files, beside a file that isn't the page's."""
    build = tmp_path / "build"
    (build / "_app").mkdir(parents=True)
    (build / "index.html").write_text("<!doctype html>", encoding="utf-8")
    (build / "_app" / "start.js").write_text("start()", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("secret", encoding="utf-8")
    with serving(SandboxServer(Sandbox(), editor_build=build)) as url:
        yield url


def test_server_serves_the_built_page(editor_build_url: str) -> None:
    status, content_type, page = get(editor_build_url + "/")

    assert (status, content_type, page) == (200, "text/html", b"<!doctype html>")
    assert get(editor_build_url + "/_app/start.js")[::2] == (200, b"start()")


@pytest.mark.parametrize("path", ["/missing.js", "/_app", "/..%2Fsecret.txt", "/%2Fetc%2Fhosts"])
def test_server_serves_nothing_outside_the_built_page(editor_build_url: str, path: str) -> None:
    assert get(editor_build_url + path)[0] == 404


def test_server_serves_no_page_without_a_build(sandbox_url: str) -> None:
    assert get(sandbox_url + "/")[0] == 404


def get(url: str) -> tuple[int, str, bytes]:
    try:
        with urllib.request.urlopen(url) as response:
            return response.status, response.headers["Content-Type"], response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.headers["Content-Type"], error.read()


def test_server_shows_a_card(sandbox_url: str) -> None:
    status, content_type, page = get(
        sandbox_url + f"/sandbox/card?word={quote('כלב')}&card=Production&side=back&typed=x"
    )

    assert (status, content_type) == (200, "text/html; charset=utf-8")
    assert b"id=typeans" in page


@pytest.mark.parametrize(
    ("query", "error"),
    [
        (f"word={quote('כלב')}&card=Reading&side=top", "side is front or back"),
        (f"word={quote('גדול')}&card=Variant%201&side=front", "גדול has no Variant 1 card"),
        (
            f"word={quote('חתול')}&card=Reading&side=front",
            "the collection has 0 notes of חתול, not one",
        ),
    ],
)
def test_server_refuses_a_card_it_cannot_show(sandbox_url: str, query: str, error: str) -> None:
    status, _, reply = get(f"{sandbox_url}/sandbox/card?{query}")

    assert (status, json.loads(reply)) == (400, {"error": error})


def test_server_serves_a_picture_a_card_names(sandbox_url: str) -> None:
    picture = picture_fixtures()[0]

    status, content_type, body = get(f"{sandbox_url}/sandbox/media/{quote(picture.name)}")

    assert (status, content_type, body) == (200, "image/jpeg", picture.read_bytes())


@pytest.mark.parametrize("name", ["missing.jpg", "..%2Fcollection.anki2"])
def test_server_serves_nothing_outside_the_media_folder(sandbox_url: str, name: str) -> None:
    status, _, _ = get(f"{sandbox_url}/sandbox/media/{name}")

    assert status == 404


@pytest.mark.skipif(sys.platform == "win32", reason="Windows ends the process without a SIGTERM")
def test_main_removes_the_collection_when_stopped(tmp_path: Path) -> None:
    process = subprocess.Popen(
        [sys.executable, "-m", "hebrew_editor.sandbox"],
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
        [sys.executable, "-m", "hebrew_editor.sandbox", "missing"],
        capture_output=True,
        text=True,
        timeout=30,
    )

    assert result.returncode == 2
    assert result.stdout == ""
    assert result.stderr.endswith("sandbox: error: tests/scenarios/ has no scenario missing\n")
    assert "Traceback" not in result.stderr
