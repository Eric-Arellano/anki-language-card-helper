// What a learner does in the editor, so a spec reads as the clicks that reach its state.
import { fileURLToPath } from 'node:url';
import { expect, type Locator, type Page } from '@playwright/test';

export function sectionTitled(page: Page, title: string): Locator {
  return page.getByRole('region', { name: title, exact: true });
}

/** One part of “Make your cards better”, with its name, which `Row.svelte` sets beside it. */
export function betterCardsRow(page: Page, name: string): Locator {
  // A field's own label, for screen readers, can repeat the name after it.
  return sectionTitled(page, 'Make your cards better')
    .getByText(name, { exact: true })
    .first()
    .locator('..');
}

export function editorHeader(page: Page): Locator {
  return page.locator('main > header');
}

/** Opens Settings, over the word in progress. */
export async function openSettings(page: Page): Promise<void> {
  await page
    .getByRole('navigation', { name: 'Card helper' })
    .getByRole('button', { name: 'Settings' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
}

export function saveBar(page: Page): Locator {
  return page.getByRole('region', { name: 'Save', exact: true });
}

// Once the header says whether Anki is ready to save to.
export async function openEditor(page: Page): Promise<void> {
  await page.goto('/');
  await expect(editorHeader(page)).toBeVisible();
}

export async function typeWordIntoNewCard(page: Page, word: string): Promise<void> {
  await openEditor(page);
  await page.getByLabel('Word, in Hebrew or English', { exact: true }).fill(word);
  await waitForDeckSearch(page);
  await waitForWiktionaryLookup(page);
}

// The answer replaces a line saying Wiktionary is looking the word up.
async function waitForWiktionaryLookup(page: Page): Promise<void> {
  await expect(page.getByRole('region', { name: 'Dictionary' })).not.toContainText('Looking up');
}

// The answer blanks while a new search waits for typing to pause.
async function waitForDeckSearch(page: Page): Promise<void> {
  await expect(
    page
      .getByRole('region', { name: 'Already in the deck' })
      .getByText(/Not in the deck yet|in your deck|Same root/),
  ).toBeVisible();
}

/** Picks the Wiktionary entry whose first definition is `definition`, or matches it. */
export async function pickWiktionaryEntry(page: Page, definition: string | RegExp): Promise<void> {
  await page
    .getByRole('region', { name: 'Dictionary' })
    .getByRole('button')
    .filter({ has: page.getByText(definition, { exact: true }) })
    .click();
  await expect(page.getByText(/^Filled in (the blanks )?from Wiktionary:$/)).toBeVisible();
  // A new card's pick searches the deck for the entry's title too.
  if (await page.getByRole('heading', { level: 1, name: 'New word' }).isVisible()) {
    await waitForDeckSearch(page);
  }
}

export async function openNoteFromDeck(page: Page, word: string): Promise<void> {
  await typeWordIntoNewCard(page, word);
  await page
    .getByRole('region', { name: 'Already in the deck' })
    .getByRole('button')
    .filter({ hasText: 'Edit' })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: /^Editing / })).toBeVisible();
  await waitForWiktionaryLookup(page);
}

export async function choosePartOfSpeech(page: Page, label: string): Promise<void> {
  // The legend's required mark is part of the group's name.
  await page
    .getByRole('group', { name: /^Part of speech\b/ })
    .getByText(label, { exact: true })
    .click();
}

/** Shows the first example, which waits behind a button until a word has one. */
export async function addExample(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^\+ (Write your own|Add an example sentence)$/ }).click();
}

/** Writes the first example, showing it first if the word has none. */
export async function typeExample(page: Page, hebrew: string, english: string): Promise<void> {
  const first = page.getByLabel('Example 1 in Hebrew');
  if (!(await first.isVisible())) await addExample(page);
  await first.fill(hebrew);
  await page.getByLabel('Example 1 in English').fill(english);
}

/** Shows the first tricky form's fields, which wait behind a button until a word uses them. */
export async function addTrickyForm(page: Page): Promise<void> {
  await page.getByRole('button', { name: '+ Add a card for a tricky form' }).click();
}

/** Checks the box that offers a card for the word's first tricky form. */
export async function checkTrickyForm(page: Page): Promise<void> {
  await sectionTitled(page, 'Tricky forms')
    .getByText(/^Add a card for/)
    .first()
    .click();
}

/** Shows Comments, which waits behind a button until a word has one. */
export async function addComment(page: Page): Promise<void> {
  await page.getByRole('button', { name: '+ Add a comment to show with the answer' }).click();
}

export async function typeEnglishMeaning(page: Page, meaning: string, index = 0): Promise<void> {
  const label = index === 0 ? 'English meaning' : `English meaning ${index + 1}`;
  await page.getByRole('textbox', { name: label, exact: true }).fill(meaning);
}

/** Teaches `meaning` alone, taking the rest of what Wiktionary offers off the card. */
export async function teachOnlyMeaning(page: Page, meaning: string): Promise<void> {
  await typeEnglishMeaning(page, meaning);
  const others = sectionTitled(page, 'Meanings').getByRole('button', {
    name: /^Remove English meaning \d/,
  });
  while ((await others.count()) > 0) await others.last().click();
}

/** Adds the word that is ready, without asking Claude to check it. */
export async function addToDeck(page: Page): Promise<void> {
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByText('Added to the deck.')).toBeVisible();
}

/** A picture or recording from `tests/fixtures/media/`, which are ours to publish. */
export function fixtureMediaPath(filename: string): string {
  return fileURLToPath(new URL(`../../../../tests/fixtures/media/${filename}`, import.meta.url));
}

/** Attaches `filenames` from `tests/fixtures/media/` with Choose files, in the `label` widget. */
export async function attachImages(page: Page, label: string, ...filenames: string[]) {
  const widget = page.getByRole('group', { name: label, exact: true });
  await widget.locator('input[type=file]').setInputFiles(filenames.map(fixtureMediaPath));
  const images = widget.getByRole('img');
  await expect(images).toHaveCount(filenames.length);
  // Loaded, so the capture never catches one half drawn.
  for (const image of await images.all()) {
    await expect(image).toHaveJSProperty('complete', true);
  }
}

// The fixture's כלב, with the faults the recorded check found planted in it, as they were when it
// was recorded. Claude's findings show only for a field that holds text. The fixture predates the
// part of speech, which a check needs.
export async function plantKelevFaults(page: Page): Promise<void> {
  await openNoteFromDeck(page, 'כלב');
  await choosePartOfSpeech(page, 'Noun');
  await typeExample(page, 'הכלב שלי גדולה ונחמדה.', 'My dog is big and nice.');
  await addComment(page);
  await page.getByRole('textbox', { name: 'Comments', exact: true }).fill('כלב is feminine.');
}

// Asked as the recorded reply was: לִשְׁמֹר, with the line “to keep, guard”.
export async function typeLishmor(page: Page): Promise<void> {
  await typeWordIntoNewCard(page, 'לשמור');
  await choosePartOfSpeech(page, 'Verb');
  await page.getByLabel('Infinitive, with niqqud').fill('לִשְׁמֹר');
  await typeEnglishMeaning(page, 'to keep, guard');
}

/** Makes the clipboard refuse a copy, as a webview may, so Copy details shows the details instead. */
export async function refuseClipboard(page: Page): Promise<void> {
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('Refused'));
  });
}
