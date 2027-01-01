import type { DictionaryCandidate, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { toComparisonKey } from '@anki-hebrew/hebrew/normalize.ts';

type Link = {
  label: string;
  url: (encodedText: string) => `https://${string}`;
};

// Each is shown beside what it feeds. An image search is labelled by the text it searches, after
// “or search for”, so its own label shows only while that text is blank.
export const LINKS = {
  wiktionary: {
    label: 'Wiktionary',
    url: (text) => `https://en.wiktionary.org/wiki/${text}#Hebrew`,
  },
  pealim: {
    label: 'Pealim',
    url: (text) => `https://www.pealim.com/search/?q=${text}`,
  },
  tatoeba: {
    label: 'Tatoeba',
    url: (text) => `https://tatoeba.org/en/sentences/search?from=heb&to=eng&query=${text}`,
  },
  forvo: {
    label: 'Forvo',
    url: (text) => `https://forvo.com/word/${text}/#he`,
  },
  'images-en': {
    label: 'the English',
    url: (text) => `https://www.google.com/search?udm=2&q=${text}`,
  },
  'images-he': {
    label: 'the Hebrew',
    url: (text) => `https://www.google.com/search?udm=2&q=${text}`,
  },
} satisfies Record<string, Link>;

/** The link that searches `text`, or `undefined` while `text` is blank. */
export function buildLinkUrl(link: Link, text: string): string | undefined {
  const trimmed = text.trim();
  if (trimmed === '') return undefined;
  return link.url(encodeURIComponent(trimmed));
}

/**
 * What to search images for, given a tricky form's English prompt: “babies” and “infants” for “good
 * babies, infants”, since both at once find worse images. The “good” is there only so the answer has
 * טוב to match, and brackets make the images worse too, as does an explanation after a colon.
 */
export function promptImageSearches(prompt: string): string[] {
  const synonyms = prompt
    // Also a bracket still being typed.
    .replace(/\([^)]*\)?/g, '')
    .replace(/:(\s.*)?$/s, '')
    .split(/[,;/]/)
    .map((synonym) => synonym.trim().replace(/^good\s+/i, ''))
    .filter((synonym) => synonym !== '');
  if (synonyms.length > 0) return synonyms;
  return prompt.trim() === '' ? [] : [prompt.trim()];
}

type WiktionaryPage = {
  title: string;
  // `undefined` where nothing says whether Wiktionary has it.
  hasEntry: boolean | undefined;
};

/**
 * The Wiktionary page for the word: the picked entry's, else the word's own while it has one, else
 * the lemma's when only one title could be meant.
 */
export function wiktionaryPage({
  word,
  verbPast,
  picked,
  lookup,
}: {
  word: string;
  // The unpointed past for “he”, while the note holds one.
  verbPast: string | undefined;
  picked: DictionaryCandidate | undefined;
  // `undefined` until a lookup answers, or when it fails.
  lookup: DictionaryLookup | undefined;
}): WiktionaryPage {
  if (picked !== undefined) return { title: picked.title, hasEntry: true };
  // Titles never carry niqqud.
  const typed = toComparisonKey(word);
  if (lookup?.titleHasEntry) return { title: typed, hasEntry: true };

  // Wiktionary titles a verb by its past for “he”, never its infinitive, which the note is keyed
  // by: `לבוא` has no page, and `בא` is it. The past is the human's own, so it outranks the lemmas.
  const past = toComparisonKey(verbPast ?? '').trim();
  if (past !== '') return { title: past, hasEntry: undefined };

  // A spelling that only differs isn't the word, and lemmas of two titles leave the choice open.
  const lemmaTitles = new Set(
    lookup?.match === 'exact' ? lookup.candidates.map((candidate) => candidate.title) : [],
  );
  const [lemmaTitle] = lemmaTitles;
  if (lemmaTitles.size === 1 && lemmaTitle !== undefined) {
    return { title: lemmaTitle, hasEntry: true };
  }
  return { title: typed, hasEntry: lookup === undefined ? undefined : false };
}
