// The cards Anki makes from the note type, rendered by Anki itself through the sandbox. A change to
// a template or the Styling changes these images. Mobile width, where a line wraps
// and a picture shrinks, apart from one front: its picture's size is all that a wider card changes.
import { expect, type Page } from '@playwright/test';
import {
  addToDeck,
  addTrickyForm,
  choosePartOfSpeech,
  openNoteFromDeck,
  pickWiktionaryEntry,
  saveBar,
  sectionTitled,
  teachOnlyMeaning,
  typeEnglishMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

type Side = 'front' | 'back';

type Card = {
  // The note's Word, which names it in the sandbox.
  word: string;
  cardType: string;
  // What the learner types into a Writing card's box, which the back compares with Answer.
  typed?: string;
  // The sides to capture, when not both.
  sides?: readonly Side[];
};

// The three samples, each with every card Anki makes for it. They hold no
// recording, so their cards read the word aloud instead. A side that would look like another's is
// left out, such as every Listening front but the one of כלב.
const SAMPLES: Record<string, Card> = {
  'kelev-reading': { word: 'כלב', cardType: 'Reading' },
  'kelev-writing': { word: 'כלב', cardType: 'Writing', typed: 'כלב טוב', sides: ['back'] },
  'kelev-listening': { word: 'כלב', cardType: 'Listening' },
  'kelev-tricky-form-1': { word: 'כלב', cardType: 'Tricky form 1' },
  'gadol-reading': { word: 'גדול', cardType: 'Reading', sides: ['back'] },
  'gadol-writing': { word: 'גדול', cardType: 'Writing', typed: 'גדול' },
  'gadol-listening': { word: 'גדול', cardType: 'Listening', sides: ['back'] },
  'lalechet-reading': { word: 'ללכת', cardType: 'Reading', sides: ['back'] },
  'lalechet-writing': { word: 'ללכת', cardType: 'Writing', typed: 'ללכת הלך' },
  'lalechet-listening': { word: 'ללכת', cardType: 'Listening', sides: ['back'] },
};

// אמא holds a recording, which its cards play, and pictures.
const IMA: Record<string, Card> = {
  'ima-reading': { word: 'אמא', cardType: 'Reading', sides: ['back'] },
  // A slip in agreement, so the back shows what the comparison marks wrong and missing.
  'ima-writing': { word: 'אמא', cardType: 'Writing', typed: 'אמא טוב' },
  'ima-listening': { word: 'אמא', cardType: 'Listening', sides: ['back'] },
};

for (const [name, card] of Object.entries(SAMPLES)) {
  test(name, async ({ page, sandbox }) => {
    await expectCard(page, sandbox.url, name, card);
  });
}

test('kelev-writing-front on a computer', async ({ page, sandbox }) => {
  await openCard(page, sandbox.url, { word: 'כלב', cardType: 'Writing' }, 'front');
  await expectScreenshots(page, 'kelev-writing-front', ['desktop']);
});

test.describe('with אמא holding a recording', () => {
  test.use({ anki: { scenario: 'two-examples' } });

  for (const [name, card] of Object.entries(IMA)) {
    test(name, async ({ page, sandbox }) => {
      await expectCard(page, sandbox.url, name, card);
    });
  }
});

// No recorded note is a noun of both genders, so the card helper adds רוח from Wiktionary first. The
// feminine טובה is marked wrong, which is when the learner most needs the card to name both genders.
test('ruach-writing-back, a noun of both genders', async ({ page, sandbox }) => {
  await typeWordIntoNewCard(page, 'רוח');
  await pickWiktionaryEntry(page, /^Wind, a wind/);
  await teachOnlyMeaning(page, 'wind');
  await addToDeck(page);

  const card = { word: 'רוח', cardType: 'Writing', typed: 'רוח טובה' };
  await openCard(page, sandbox.url, card, 'back');
  await expectScreenshots(page, 'ruach-writing-back', ['mobile']);
});

test('sefer-reading-front, with its hint', async ({ page, sandbox }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await expect(sectionTitled(page, 'Reading hint').getByRole('textbox')).not.toHaveValue('');
  await addToDeck(page);
  await openCard(page, sandbox.url, { word: 'ספר', cardType: 'Reading' }, 'front');
  await expectScreenshots(page, 'sefer-reading-front', ['mobile']);
});

// ספר could be read as other words, so only the learner's choice leaves its hint out.
test('sefer-reading-front, with no hint chosen', async ({ page, sandbox }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  const hint = sectionTitled(page, 'Reading hint');
  await expect(hint.getByText('could also be read as:')).toBeVisible();
  await hint.getByRole('textbox').fill('');
  await hint.getByRole('button', { name: 'No hint needed' }).click();
  await addToDeck(page);
  await openCard(page, sandbox.url, { word: 'ספר', cardType: 'Reading' }, 'front');
  await expectScreenshots(page, 'sefer-reading-front-no-hint', ['mobile']);
});

// The front says “not” before the deck's other words, and the back “also”.
test.describe('with מכונית and אוטו, two words for “car”', () => {
  test.use({ anki: { scenario: 'same-meaning' } });

  test('rechev-writing, naming other words', async ({ page, sandbox }) => {
    await typeWordIntoNewCard(page, 'רכב');
    await typeEnglishMeaning(page, 'car');
    await choosePartOfSpeech(page, 'Noun');
    await page.getByText('Masculine', { exact: true }).click();
    await addToDeck(page);
    await expectCard(page, sandbox.url, 'rechev-writing', {
      word: 'רכב',
      cardType: 'Writing',
      typed: 'רכב טוב',
    });
  });

  test('rechev-writing-front, naming other words for one of several meanings', async ({
    page,
    sandbox,
  }) => {
    await typeWordIntoNewCard(page, 'רכב');
    await typeEnglishMeaning(page, 'car');
    const meanings = sectionTitled(page, 'Meanings');
    await meanings.getByRole('button', { name: '+ Another meaning' }).click();
    await typeEnglishMeaning(page, 'upper millstone', 1);
    await choosePartOfSpeech(page, 'Noun');
    await page.getByText('Masculine', { exact: true }).click();
    await addToDeck(page);
    await openCard(page, sandbox.url, { word: 'רכב', cardType: 'Writing' }, 'front');
    await expectScreenshots(page, 'rechev-writing-front-several-meanings', ['mobile']);
  });

  test('rechev-tricky-form-1-front, naming other words', async ({ page, sandbox }) => {
    await typeWordIntoNewCard(page, 'רכב');
    await typeEnglishMeaning(page, 'car');
    await choosePartOfSpeech(page, 'Noun');
    await page.getByText('Masculine', { exact: true }).click();
    await addTrickyForm(page);
    await page.getByRole('textbox', { name: 'Tricky form 1: English prompt' }).fill('good cars');
    await page.getByRole('textbox', { name: /^Tricky form 1: Hebrew answer/ }).fill('רְכָבִים טוֹבִים');
    await addToDeck(page);
    await openCard(page, sandbox.url, { word: 'רכב', cardType: 'Tricky form 1' }, 'front');
    await expectScreenshots(page, 'rechev-tricky-form-1-front', ['mobile']);
  });
});

// Each plural has the ending of the other gender, and the back says so.
for (const { name, word, entry, meaning } of [
  { name: 'shulchan', word: 'שולחן', entry: /^table/, meaning: 'table' },
  { name: 'ir', word: 'עיר', entry: 'city', meaning: 'city' },
]) {
  test(`${name}-tricky-form-1-back, a plural whose ending misleads`, async ({ page, sandbox }) => {
    await typeWordIntoNewCard(page, word);
    await pickWiktionaryEntry(page, entry);
    await teachOnlyMeaning(page, meaning);
    await page.getByRole('button', { name: /^Use .+ as Tricky form 1$/ }).click();
    await addToDeck(page);
    await openCard(page, sandbox.url, { word, cardType: 'Tricky form 1' }, 'back');
    await expectScreenshots(page, `${name}-tricky-form-1-back`, ['mobile']);
  });
}

test('lalechet-tricky-form-1-back, a verb with its other forms', async ({ page, sandbox }) => {
  await openNoteFromDeck(page, 'ללכת');
  await addTrickyForm(page);
  await page.getByRole('textbox', { name: 'Tricky form 1: English prompt' }).fill('I will go');
  await page.getByRole('textbox', { name: /^Tricky form 1: Hebrew answer/ }).fill('אֵלֵךְ');
  await saveBar(page).getByRole('button', { name: 'Save without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Save changes' }).click();
  await expect(saveBar(page).getByText(/^Saved/)).toBeVisible();
  await openCard(page, sandbox.url, { word: 'ללכת', cardType: 'Tricky form 1' }, 'back');
  await expectScreenshots(page, 'lalechet-tricky-form-1-back', ['mobile']);
});

// Only a browser runs the Styling that picks the line, so this checks it here, without an image each.
test('a tricky form says why only when the ending of its plural misleads', async ({
  page,
  sandbox,
}) => {
  await openCard(page, sandbox.url, { word: 'כלב', cardType: 'Tricky form 1' }, 'back');
  async function why(gender: string, form: string): Promise<string> {
    return await page.locator('.why-tricky').evaluate(
      (element: HTMLElement, data) => {
        Object.assign(element.dataset, data);
        return getComputedStyle(element, '::after').content;
      },
      // As Anki stores a field.
      { gender, form: form.normalize('NFC') },
    );
  }

  const masculine = '"The noun is masculine, but its plural ends in ־וֹת."';
  expect(await why('m', 'שֻׁלְחָנוֹת טוֹבִים')).toBe(masculine);
  expect(await why('m', 'שְׂדוֹת תְּעוּפָה טוֹבִים')).toBe(masculine);
  const feminine = '"The noun is feminine, but its plural ends in ־ים."';
  expect(await why('f', 'עָרִים טוֹבוֹת')).toBe(feminine);
  expect(await why('f', 'חִטִּים טוֹבוֹת')).toBe(feminine);
  const dual = '"The noun is feminine, but its plural ends in ־ַיִם."';
  expect(await why('f', 'כְּנָפַיִם טוֹבוֹת')).toBe(dual);
  expect(await why('f', 'שִׁנַּיִם טוֹבוֹת')).toBe(dual);

  for (const [gender, form] of [
    // A regular plural, and one whose letters change.
    ['m', 'כְּלָבִים טוֹבִים'],
    ['m', 'בָּתִּים'],
    // A regular plural, with a second word that ends like the other gender.
    ['f', 'חֲנוּיוֹת סְפָרִים טוֹבוֹת'],
    ['m', 'בָּתֵּי כְּנֵסִיּוֹת טוֹבִים'],
    // A noun of both genders.
    ['mf', 'רוּחוֹת טוֹבִים'],
    // A feminine's own plural, on the card of its masculine.
    ['m', 'נָשִׁים טוֹבוֹת'],
  ] as const) {
    expect(await why(gender, form), form).toBe('none');
  }
});

// Slang that Wiktionary lacks, so its cards show the answer without niqqud and have nothing to play.
test('fadicha, a noun without niqqud', async ({ page, sandbox }) => {
  await typeWordIntoNewCard(page, 'פדיחה');
  await typeEnglishMeaning(page, 'embarrassing moment');
  await choosePartOfSpeech(page, 'Noun');
  await page.getByText('Feminine', { exact: true }).click();
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await expect(saveBar(page).getByText(/^Adding פדיחה will make two cards/)).toBeVisible();
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByText('Added to the deck.')).toBeVisible();

  const reading = { word: 'פדיחה', cardType: 'Reading' };
  await openCard(page, sandbox.url, reading, 'back');
  await expectScreenshots(page, 'fadicha-reading-back', ['mobile']);
  const writing = { word: 'פדיחה', cardType: 'Writing', typed: 'פדיחה טובה' };
  await openCard(page, sandbox.url, writing, 'back');
  await expectScreenshots(page, 'fadicha-writing-back', ['mobile']);
});

async function expectCard(page: Page, sandboxUrl: string, name: string, card: Card) {
  for (const side of card.sides ?? (['front', 'back'] as const)) {
    await openCard(page, sandboxUrl, card, side);
    await expectScreenshots(page, `${name}-${side}`, ['mobile']);
  }
}

async function openCard(page: Page, sandboxUrl: string, card: Card, side: Side) {
  const query = new URLSearchParams({
    word: card.word,
    card: card.cardType,
    side,
    typed: card.typed ?? '',
  });
  await page.goto(`${sandboxUrl}/sandbox/card?${query}`);
  // Every picture drawn, since a shot taken before one loads catches a page of another height.
  await page.waitForFunction(() =>
    Array.from(document.images).every((image) => image.complete && image.naturalWidth > 0),
  );
}
