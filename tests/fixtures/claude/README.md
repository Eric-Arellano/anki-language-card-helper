Replies from the Anthropic API, saved as the SDK's `beta.messages.create` returned them, except that
the Reading hint has since been renamed in them:

- `suggest-sefer.json`: the suggestions for סֵפֶר, “book”, with its homographs from the fixture
  dictionary, captured on 2026-11-13.
- `check-kelev-planted.json`: the check of the כלב note from `tests/fixtures/anki/`, with an
  example with feminine adjectives and a wrong note planted in it, captured on 2026-12-29.
- `meanings-lishmor.json`: the meanings for לִשְׁמֹר with the line “to keep, guard” and no
  Wiktionary entry, which Claude kept with את, noting that על is as common, beside the line's
  meanings with על and ל, captured on 2026-12-21.
- `meanings-amar.json`: the meanings for לוֹמַר with no lines and the three Wiktionary
  definitions of אָמַר, the first of which Claude made three meanings of, captured on 2026-12-21.
- `meanings-yashav.json`: the meanings for לָשֶׁבֶת with no lines and the three Wiktionary
  definitions of יָשַׁב, the first two of which Claude combined, captured on 2026-12-21.
- `meanings-kelev.json`: the meanings for כֶּלֶב with no lines and its two Wiktionary definitions, the
  first of which Claude shortened from 24 words to “dog”, captured on 2026-12-24.
- `meanings-tzara.json`: the meanings for צָרָה with no lines and its Wiktionary definition “tragedy,
  trouble, misfortune, distress”, with a search for a picture of it, captured on 2026-12-31.

Error bodies, as the API answered with them:

- `spend-limit-reached.json`: the 400 for an organization at the monthly spend limit it set,
  captured on 2026-11-29.
- `spend-cap-reached.json`: the 429 for an organization past its tier's monthly cap, copied from
  [Anthropic's rate limits docs](https://platform.claude.com/docs/en/api/rate-limits#reaching-your-spend-cap)
  on 2026-11-29, since reaching it for real takes the tier's whole monthly spend.
- `credit-balance-spent.json`: the 400 for an account whose prepaid balance is spent, copied from the
  error log in [anthropics/claude-code#114296](https://github.com/anthropics/claude-code/issues/114296),
  from 2026-12-05.
- `invalid-api-key.json`: the 401 for an API key Anthropic refuses, captured on 2026-12-15 with a
  made-up key.
