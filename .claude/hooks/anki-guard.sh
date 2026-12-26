#!/usr/bin/env bash
# Guards Bash commands that reach AnkiConnect (port 8765), which talks to the human's real
# collection. Enforces the allowlist in AGENTS.md: read-only actions pass through to the normal
# permission flow, `storeMediaFile` prompts, and every other action is denied, `addNote` and
# `updateNoteFields` included: only the app's buttons write notes, and they go through the add-on.
# The app's reads are also listed in `packages/anki/src/client.ts` and in `ankiconnect.py` under
# `apps/addon/src/hebrew_editor/`: change all of them together.
#
# *Rejected: an `ask` rule on `Bash(curl *:8765*)`, because it prompted on every read-only query
# and never covered a request sent any way other than curl.*
#
# It reads only literal `"action": "…"` pairs, so it catches mistakes, not deliberate disguise. A
# curl or wget naming no action (a body from `-d @file`, say) prompts rather than passes.
#
# The sandbox Anki (`pnpm sandbox`) listens on a port of its own and doesn't speak AnkiConnect, so
# this hook leaves it alone.

set -uo pipefail

command=$(jq -r '.tool_input.command // empty')
[[ $command == *8765* ]] || exit 0

decide() {
  jq -n --arg decision "$1" --arg reason "$2" '{
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: $decision,
      permissionDecisionReason: $reason
    }
  }'
  exit 0
}

# The optional backslashes match JSON written inside a double-quoted shell string.
actions=$(grep -oE "\\\\?[\"']action\\\\?[\"'] *: *\\\\?[\"'][A-Za-z]*" <<<"$command" |
  sed -E "s/.*[\"']([A-Za-z]*)$/\1/")
if [[ -z $actions ]]; then
  # Without curl or wget it is source code that mentions the port, written through a heredoc.
  grep -qwE 'curl|wget' <<<"$command" || exit 0
  decide ask 'AnkiConnect request with no action this hook can read'
fi

# Decided after the loop, so a prompting action can't shadow a denied one later in the command.
prompt_reason=''
for action in $actions; do
  case $action in
    version | deckNames | modelNames | modelFieldNames | modelFieldDescriptions | modelTemplates | modelStyling | findNotes | retrieveMediaFile | notesInfo) ;;
    # Reads of how cards are scheduled, for curl. The app never sends them, so client.ts lacks them.
    # *Rejected: `cardReviews`, because it creates the deck it names when there is none.*
    getDeckConfig | findCards | cardsInfo | getReviewsOfCards) ;;
    storeMediaFile) prompt_reason='AnkiConnect storeMediaFile writes a file into your Anki media folder' ;;
    addNote) decide deny 'AnkiConnect addNote adds a note, which only Add to deck in the app may do' ;;
    updateNoteFields) decide deny 'AnkiConnect updateNoteFields edits a note, which only Save changes in the app may do' ;;
    *) decide deny "AnkiConnect action $action is not on the allowlist in AGENTS.md" ;;
  esac
done

[[ -z $prompt_reason ]] || decide ask "$prompt_reason"

exit 0
