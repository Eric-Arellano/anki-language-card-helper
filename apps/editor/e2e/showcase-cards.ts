// The cards on the site's home page, written by `pnpm showcase` to
// `apps/docs/src/assets/showcase/try-cards.json`, with their pictures beside it.
//
// Each word is added in the card helper as a learner would, so the site shows only what the card
// helper really fills in, and Anki renders each card and marks each typed answer, so the site
// reimplements neither. What the site says about each word is in
// `apps/docs/src/components/try-cards.ts`.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';
import {
  attachImages,
  pickWiktionaryEntry,
  saveBar,
  sectionTitled,
  typeEnglishMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { test } from './lib/test.ts';

const SHOWCASE = fileURLToPath(new URL('../../docs/src/assets/showcase/', import.meta.url));

type Word = {
  // What the learner types, and the Wiktionary entry they pick.
  typed: string;
  entry: string | RegExp;
  // What the card says it means, when Wiktionary's wording is longer.
  meaning: string;
  // The note's Word, when it isn't what was typed: a verb's is its infinitive.
  word?: string;
  picture?: string;
  readingHint?: string;
  example?: { hebrew: string; english: string };
  // The one card the site shows. A Writing card is typed: `wrong` is an answer to show marked.
  card: { type: 'Writing'; right: string; wrong?: string } | { type: 'Reading' };
};

type WordOnSite = {
  // Each Grammar field Wiktionary filled in, by the field's label in the card helper.
  filledIn: Record<string, string>;
  // The HTML inside the card, as Anki rendered it. `back` is after typing the right answer, where
  // the card is typed, and `wrongBack` after typing the wrong one.
  front: string;
  back: string;
  wrongBack?: string;
};

const WORDS: Record<string, Word> = {
  // *Rejected: חתול, because Apple's Hebrew voices leave out the ח of חָתוּל.*
  shulchan: {
    typed: 'שולחן',
    entry: /^table/,
    meaning: 'table',
    picture: 'wooden-table.jpg',
    card: { type: 'Writing', right: 'שולחן טוב', wrong: 'שולחן טובה' },
  },
  lashevet: {
    typed: 'ישב',
    entry: /^to sit/,
    meaning: 'to sit',
    word: 'לשבת',
    card: { type: 'Writing', right: 'לשבת ישב' },
  },
  sefer: {
    typed: 'ספר',
    entry: 'book',
    meaning: 'book',
    // Claude's own suggestions, from `tests/fixtures/claude/suggest-sefer.json`.
    readingHint: 'קראתי ספר',
    example: { hebrew: 'אני קורא ספר מעניין', english: "I'm reading an interesting book" },
    card: { type: 'Reading' },
  },
  ir: {
    typed: 'עיר',
    entry: 'city',
    meaning: 'city',
    card: { type: 'Writing', right: 'עיר טובה' },
  },
};

test('try-cards', async ({ page, sandbox }) => {
  const words: Record<string, WordOnSite> = {};
  let styling = '';
  for (const [id, word] of Object.entries(WORDS)) {
    const filledIn = await addToDeck(page, word);
    const query = {
      word: word.word ?? word.typed,
      card: word.card.type,
      picture: `try-${id}.jpg`,
    };
    const { right, wrong } = word.card.type === 'Writing' ? word.card : {};
    const front = await readCard(page, sandbox.url, { ...query, side: 'front' });
    // The same on every card.
    styling = front.styling;
    words[id] = {
      filledIn,
      front: front.html,
      back: await readBack(page, sandbox.url, { ...query, typed: right }),
      ...(wrong && { wrongBack: await readBack(page, sandbox.url, { ...query, typed: wrong }) }),
    };
  }
  await writeFile(`${SHOWCASE}try-cards.json`, `${JSON.stringify({ styling, words }, null, 2)}\n`);
});

/** Adds `word` as a learner would, and returns what Wiktionary filled in under Grammar. */
async function addToDeck(page: Page, word: Word): Promise<Record<string, string>> {
  await typeWordIntoNewCard(page, word.typed);
  await pickWiktionaryEntry(page, word.entry);
  const filledIn = await grammarFilledIn(page);

  const meanings = sectionTitled(page, 'Meanings');
  await typeEnglishMeaning(page, word.meaning);
  for (const other of (await meanings.getByRole('checkbox').all()).slice(1)) await other.uncheck();
  // Only a verb's meaning asks for one, and the one verb here takes none.
  const preposition = meanings.getByRole('combobox', { name: /^Preposition/ }).first();
  if (await preposition.isVisible()) await preposition.selectOption('None');

  if (word.readingHint) {
    await page.getByLabel('Reading hint').fill(word.readingHint);
  }
  if (word.example) {
    await page.getByLabel('Example 1 in Hebrew').fill(word.example.hebrew);
    await page.getByLabel('Example 1 in English').fill(word.example.english);
  }
  if (word.picture) await attachImages(page, 'Images', word.picture);
  else await sectionTitled(page, 'Media').getByText('No image for this word').click();

  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByText('Added to the deck.')).toBeVisible();
  return filledIn;
}

/** Every field of the Grammar section that Wiktionary filled in, by its label. */
async function grammarFilledIn(page: Page): Promise<Record<string, string>> {
  const grammar = sectionTitled(page, 'Grammar');
  // The section's only menu, which a verb alone has.
  const menu = grammar.locator('select');
  const binyan = (await menu.isVisible()) ? await menu.inputValue() : '';
  const fields = await grammar.locator('input').evaluateAll((inputs: HTMLInputElement[]) =>
    inputs.map((input) => ({
      type: input.type,
      label: (input.labels?.[0]?.textContent ?? '').replace('*', '').trim(),
      value: input.value,
      checked: input.checked,
    })),
  );
  return Object.fromEntries([
    ...(binyan ? [['Binyan', binyan]] : []),
    ...fields.flatMap(({ type, label, value, checked }) => {
      // A noun's gender is the section's only radio.
      if (type === 'radio') return checked ? [['Gender', label]] : [];
      return type === 'text' && value ? [[label, value]] : [];
    }),
  ]);
}

type Card = {
  word: string;
  card: string;
  side: 'front' | 'back';
  typed?: string;
  // What to save the card's picture as, if it has one.
  picture: string;
};

async function readBack(page: Page, sandboxUrl: string, card: Omit<Card, 'side'>): Promise<string> {
  return (await readCard(page, sandboxUrl, { ...card, side: 'back' })).html;
}

/** A card as Anki renders it, apart from the styling every card shares, with its picture saved. */
async function readCard(
  page: Page,
  sandboxUrl: string,
  { picture, ...query }: Card,
): Promise<{ html: string; styling: string }> {
  await page.goto(
    `${sandboxUrl}/sandbox/card?${new URLSearchParams({ ...query, typed: query.typed ?? '' })}`,
  );
  const image = page.locator('#qa img');
  if ((await image.count()) > 0) {
    const url = await image.evaluate((element: HTMLImageElement) => element.src);
    await writeFile(`${SHOWCASE}${picture}`, await (await page.request.get(url)).body());
  }
  return await page.evaluate((pictureName) => {
    const styles = Array.from(document.querySelectorAll('style'));
    const styling = styles.map((style) => style.textContent).join('\n');
    for (const style of styles) style.remove();
    const html = document.querySelector('#qa')?.innerHTML.trim() ?? '';
    const ankisName = document.querySelector('#qa img')?.getAttribute('src');
    return { styling, html: ankisName ? html.replace(ankisName, pictureName) : html };
  }, picture);
}
