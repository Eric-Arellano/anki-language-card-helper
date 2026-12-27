// The editor's links to the learner site, `apps/docs/`. Each leads to a page, never to an anchor in
// one, since renaming a heading would break the link in every installed add-on. The add-on's Python
// has its own in `learner_site.py`.
//
// Help is always a page of ours, which links onward to Apple's or Anthropic's. Theirs move without
// notice, and a fix to ours reaches every learner without a release.
const HEBREW_SITE = 'https://eric-arellano.github.io/anki-language-card-helper/he/';

export const ADDING_WORDS_PAGE_URL = `${HEBREW_SITE}adding-words/`;
export const CLAUDE_PAGE_URL = `${HEBREW_SITE}claude/`;
export const HELP_PAGE_URL = `${HEBREW_SITE}help/`;
export const RECORDINGS_PAGE_URL = `${HEBREW_SITE}recordings/`;
export const STUDYING_PAGE_URL = `${HEBREW_SITE}studying/`;
