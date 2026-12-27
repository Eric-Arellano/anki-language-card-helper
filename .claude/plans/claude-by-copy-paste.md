# Claude without an API key, by copy and paste

## Context

Claude makes better cards, but an API key needs a Console account with billing, which the
learner in `learner-onboarding.md` may never set up. Many people already use a chatbot. With this
mode, the editor copies a prompt, the learner pastes it into their chat and pastes the reply back.

Saved for later. Build it only if a learner who wants Claude stops at the Console, which the
sessions in `learner-onboarding.md` would show.

## Decisions

- **The same prompts and parsing as the API path.** A reply that doesn't parse is refused with a
  message, never guessed at.
- **The copied prompt asks for the JSON the API path gets by its schema.** Through the API,
  `askForStructured` (`packages/claude/src/client.ts`) has Anthropic hold the reply to the zod
  schema. A chat holds it to nothing. So the prompt ends with the shape to answer in, and the
  pasted reply goes through the same schema. Taking the JSON out of a single code fence isn't
  guessing, since chats often wrap their JSON in one.
- **Nothing leaves the machine except what the learner pastes**, so the network rule holds.
- **The learner turns it on from the header's line about Claude.** Today, with no key, the editor
  hides what would ask Claude and says so once in the header (`ClaudeStatus.svelte`, and
  `AGENTS.md` § What the editor says). A learner who doesn't want Claude keeps that screen. One
  who chooses copy and paste then sees the Claude actions, each with "Copy prompt". The Settings page
  (`ClaudeSettings.svelte`) turns it off again, beside the key.
- **It needs no route of its own**, since the prompts and their parsing run in the browser
  (`apps/editor/src/lib/ai/`).
- **Open:** whether chat replies parse reliably enough, and which actions (the check, a verb's
  meanings, suggestions) are worth two pastes each.
- **Open:** whether a free plan's model is good enough at Hebrew. The editor asks Opus
  (`lib/ai/settings.ts`) because Hebrew is where models are weakest, and a free plan may give
  a smaller model, or not Claude at all.

## PR 1: Copy the prompt, paste the reply

- The header's line about Claude offers copy and paste when no key is set.
- Once on, each Claude action offers "Copy prompt" and a box for the reply. A reply that fails the
  schema says so, and offers "Copy prompt" again.
- The parsing of a pasted reply is a pure function, tested with real chat replies: one in a code
  fence, one with prose around it, and one mangled.

## Verification

- With no key, each action works through a free chatbot plan, and a mangled reply is refused.
- A learner who doesn't turn it on sees the editor as it is without a key today.
