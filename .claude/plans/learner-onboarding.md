# A learner gets from nothing to studying, on their own

## Context

When I showed my deck to people from my shul's Hebrew class in a ten-minute call, they were impressed
and overwhelmed. The goal is that one of them, or someone like them, uses the app without me. One
person counts. This isn't Duolingo.

That learner is in a Hebrew class, may or may not know Anki, isn't an engineer, and has a laptop,
Mac or Windows, and a phone. They give up at the first step that asks them to understand something
they didn't come for.

Each step on the way is a place to give up:
1. hearing what it is and seeing what it does;
2. installing Anki, on the computer and on the phone;
3. installing the add-on;
4. making a first card;
5. studying: what to do each day, and typing Hebrew for Writing;
6. Claude, if they want it.

A GitHub Release removes the terminal from step 3: the learner downloads a file and opens it. Setting
up the deck isn't a step, because the first word does it (`set_up.py` in the add-on). This
plan covers what's left: help that carries a learner through each step without a call with me, and
messages in the editor that this learner can act on. `.claude/rules/writing-for-learners.md` holds the
rules for both. Learners call the editor the card helper, but "editor" stays the code's name and this
plan's.

The first learner is my partner, who isn't using the app yet. Their first card may be their only
one, so it has to go well before they see it. Their attention is the scarcest thing this plan
spends, so I find what I can on my own first, and a session with them confirms the fixes rather
than finding them.

## Decisions

- **The test is a learner I don't help.** A step is done when someone new gets through it alone
  while I watch and say nothing. A call with me is what overwhelmed them, so help I give doesn't
  count.
- **Help lives where the learner is when they need it.** Where they are decides the medium:
  - *Before installing* (steps 1–3), they have only a link, so it's a page of the site: the home
    page, the pitch, and then Get started. Get started ends at opening the editor from Anki's top
    bar.
  - *In the editor* (step 4), the editor says what to do now, in a line at the moment it matters.
    `/he/adding-words/`, the guide, takes the form in small steps, and says what each part is for
    and when to skip it. The editor would be noisy if it said that on every card.
  - *Away from the editor* (steps 5–6), they are in Anki, often on the phone, in their device's
    Settings, or in Anthropic's Console, and they come back to the steps later. Each task gets its
    own page of the site: `/he/studying/`, `/he/voice/` and `/he/claude/`.
  - The site is `apps/docs/`, and its Hebrew pages are Markdown in
    `apps/docs/src/content/docs/he/`.
    `apps/docs/astro.config.ts` lists the sidebar in the order a learner meets each page, grouped by
    what they are doing: “Start here”, “Make cards”, “Study” and “More”.
  - A page's URL is its language's code and the learner's task, with nothing nested deeper, since a
    short link pastes well into a class chat and the sidebar's groups give structure.
- **One repo and one site serve every language, and each language has its own plain name.** The repo
  is `anki-language-card-helper`. A Hebrew learner sees "Hebrew Card Helper" on the site and on
  AnkiWeb, and “Hebrew card helper” in Anki's top bar and Tools menu, and on the tab. Spanish, if it
  comes, swaps in its own language. *Rejected: a coined name, such as Headword or Kelev, because a
  plain name says what the app does.*
- **Each language's pages sit under its code**: `/he/` now, and `/es/` if Spanish comes. The front
  page goes straight to `/he/` while Hebrew is the only language, and would ask which language once
  there are two. The add-on, and any link I share, name the language, so a learner who follows one
  is never asked.
  - *Rejected: Hebrew at the front page for good, because a Spanish learner who lands there would
    have to find their way out.*
  - *Rejected: Starlight's i18n for the Spanish deck, because it serves translations of one set of
    pages, and the Spanish deck would have pages of its own.*
- **The site stays on github.io**, which is free and never lapses. GitHub doesn't redirect a
  project site's URL when its repo is renamed, so once released code links to the site, the repo
  keeps its name. *Rejected: a domain of our own, because it costs money every year, and if it
  lapsed, every installed add-on would link to whoever bought it.*
- **Each step is written once**, and other pages link to it rather than restating it. That is what
  stops pages from drifting, so several files are fine.
- **Released code links to a page, never to an anchor inside one**, since a renamed heading would
  break the link in every installed add-on. The editor's links are in `apps/editor/src/lib/site.ts`
  and the add-on's in `learner_site.py`, so a URL change is one file in each. A published page's
  URL never goes away: each new page adds its path to `apps/docs/scripts/published-paths.ts`, and
  one that moves leaves a redirect.
- **Help that released code links to is ours**, not Apple's, Microsoft's or Anthropic's. Their
  help pages move without notice, and a fix to one of ours reaches every learner at once, while a
  fix to the add-on waits for a release. So the Claude status and Settings link to `/he/claude/`,
  which links onward. A link to where the learner acts, such as "Raise the limit" to the Console's
  spend limits, isn't help and stays.
- **The editor nudges only while the learner is acting, and is quiet otherwise.** A nudge appears
  only when it changes what they do next. The whole list: the first card's help, the save bar's line
  that a word is ready to add, the message asking for Hebrew letters, the review line that says the
  first word makes a deck, and the no-key Claude status. Anything not on that list, such as a tour,
  tips or a checklist, is noise.
  - The line under the empty word box names כלב only to show what to type. *Rejected: a sample word to
    try, because it may already be in a deck someone shared, and would leave the learner a card they
    didn't choose.*
- **Anki's own manual covers Anki** (reviewing, the four answer buttons, syncing), and we link to
  it. Likewise Apple's, Microsoft's and Google's pages cover their own settings where we can't
  show them. Our pages say only what is particular to this deck.
- **One action per numbered step, with a screenshot wherever the learner must find something on
  screen.** The editor's screenshots come from `pnpm showcase`, so they are recaptured with the
  others, from a narrow window, so that they stay readable on a phone. Anki's own windows are
  outside the sandbox, so `just anki-screens` captures them from the desktop app on a scratch
  folder holding only a few samples, never from my collection. A new picture of Anki is a step in
  `apps/addon/src/hebrew_editor_dev/anki_screens/capture.py`. A phone's screens are taken by hand,
  on an iPhone, and so are a Mac's System Settings.
- **A “Guide” link is always on screen, in the card helper's top bar**, `TopBar.svelte`, before
  “Settings”, and opens `/he/adding-words/`. It remembers nothing. It opens the site in the browser, so
  it looks like the editor's other links out (`ExternalLink.svelte`), not like a tab.
  - *Rejected: a “How this works” link that brings the first card's help back, because the help stays
    until the learner has added a word, and the guide says more.*
  - *Rejected: a longer label, such as “How to add a word”, because the bar has to fit a narrow window
    beside the tabs and “Settings”.*
- **The path is a chain of links**, each step written once: the home page → Get started → the
  editor (first card), with the guide beside it → the message after the first add → Studying → the
  phone. Claude branches off it: Settings and the no-key Claude status both link to `/he/claude/`.
  The voice branches off it too, from How the cards work and from Studying.
- **My partner starts on the add-on**, from a GitHub Release, so their session tests what a
  classmate will do. *Rejected: an earlier session on `just install-addon`'s copy, because I would set
  up their laptop by hand and never see anyone install it.*

## PR 1: The Guide link in the top bar

- The link, in `TopBar.svelte`.
- Screenshots of the bar at both widths, above an empty word, above a word in progress, and in Settings.

## PR 2: Get started

- Needs the first GitHub Release. It doesn't wait for AnkiWeb: `list-on-ankiweb.md` changes the
  install step if it lands later.
- `/he/get-started/`: install Anki, download the add-on's file and open it, restart Anki, and click
  “Hebrew card helper” in Anki's top bar, which takes it from there. The page says nothing of decks or
  settings. A link at the top of the home page leads to it. In the sidebar it goes in “Start here”, after
  What it is, and it ends with a link to `/he/adding-words/`.
- The download link is `releases/latest/download/hebrew-card-helper.ankiaddon`, which always fetches
  the newest release without showing the learner GitHub. The page says that a new version is the same
  download again, which keeps their words and Claude key. `/he/help/` gains a step to update, before
  reporting a problem.
- The home page's "Make your own cards" stops saying that setting up takes a terminal, and leads
  to Get started. The card helper opens in an Anki window by then, and nothing else is installed.
- `pnpm showcase` captures the editor's new screenshots.

## Verification

- `pnpm lint && pnpm check && pnpm test` for every PR, since its `test` builds the site and checks
  its links. Each editor PR adds a screenshot of each state it adds, at both of the specs' widths, and
  each page's PR a look at `pnpm site` at a phone's width. I look at them before merging, since a
  newcomer judges the card helper by how it looks too.
- After each PR, someone who hasn't seen that part does it alone while I watch and say nothing.
  Every place they stop becomes a fix before the next person. My partner, from
  the add-on's GitHub Release; a classmate, on their own computer, for Get started and the Claude
  page.
- Once, the whole path: a classmate goes from a link to the site to a first review on their phone.

## Before anyone sees it

Two checks are left, both before my partner's first session:
- **A card with Claude.** It covers Claude's notices, whose wording nobody has checked on screen:
  the tooltips on Claude's buttons, and what each line of a verb's meanings says once Claude has
  improved it. Run it in the sandbox, whose `claude-*` scenarios replay recorded replies, so it costs
  nothing. Only a word without a recorded reply needs the real API, which costs money: ask first.
- **A walkthrough in the sandbox**, of a noun (כלב), a verb (לדבר) and a word Wiktionary lacks
  (קרינג'י). Start from the `nothing-set-up` scenario, which shows a new learner's help. At each step,
  ask whether a newcomer would know what to do next from what is on screen without opening anything.

## Watching someone use it

My partner's first session is short and has one job: install the add-on and make one card, a word he
chooses, without Claude. I give him a GitHub Release that has the first card's help, so one sitting
tests the install, the first card and the messages. I send him Anki's download page and the add-on's
file, or Get started if it is up by then. I note which summaries he opens: one opened often isn't
enough on its own. Afterwards I ask one question: what was confusing? He can stop whenever he likes.

Between the install and the card, we import my full deck together, pictures and recordings included,
as `/he/sharing/` says. It has to come before his first word, or his Anki keeps the two apart. He
still gets the first card's help, since he has never added a word. His session doesn't test setup from
nothing, which a classmate's has to.

If he comes back, the next session is a card with Claude, which is what I most hope he keeps.
It shows whether the offer in the header and the cost notices make a key seem worth getting. I give
him a key from a workspace of its own in my Claude Console, which keeps his spend separate, with its
own limit, and lets me revoke his key without touching mine. A
classmate's first session, after Get started, is the first card on their own computer.

## Sharing it

Once a classmate has made it through alone, send the site to the rest of the class. Posting it
where Hebrew learners on Anki gather, such as Reddit, is optional, and comes after. A post links to
the site, whose home page lets anyone try the cards, and never to my deck. *Rejected: publishing my
deck, because its pictures and recordings aren't mine to publish, and its words are the ones I
needed.*

## Open

- **Open:** `/he/claude/`'s Console steps come from Anthropic's help pages, not from signing up. In
  the classmate's session, check what signing up asks for, the smallest purchase, and the choices
  when creating a key.

- **Open:** Studying's phone steps have no screenshots: installing the app, signing in to AnkiWeb
  and the first sync's choice to download. They are taken by hand on an iPhone.

- **Open:** `/he/voice/` has no picture of the last step, the download button beside “Carmit
  (Enhanced)”, on the Mac or the iPhone. The step's wording comes from Apple's help, so check it
  against the screen that opens from “Voice”.

- **Open:** Windows. The screenshots will be macOS and iPhone, so the Windows and Android steps may
  need words of their own where the two differ.
