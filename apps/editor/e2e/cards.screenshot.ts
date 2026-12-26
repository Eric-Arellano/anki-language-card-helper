// The cards Anki makes from the note type, rendered by Anki itself through the sandbox. A change to
// the starter deck's templates or Styling changes these images. Mobile width, where a line wraps
// and a picture shrinks, apart from one front: its picture's size is all that a wider card changes.
import { expect, type Page } from '@playwright/test';
import {
  pickWiktionaryEntry,
  saveBar,
  sectionTitled,
  typeEnglishMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

type Card = {
  // The note's Word, which names it in the sandbox.
  word: string;
  cardType: string;
  // What the learner types into a Production card's box, which the back compares with Answer.
  typed?: string;
};

// The starter deck's three samples, each with every card Anki makes for it. They hold no
// recording, so their cards read the word aloud instead.
const STARTER_DECK: Record<string, Card> = {
  'kelev-reading': { word: 'כלב', cardType: 'Reading' },
  'kelev-production': { word: 'כלב', cardType: 'Production', typed: 'כלב טוב' },
  'kelev-listening': { word: 'כלב', cardType: 'Listening' },
  'kelev-variant-1': { word: 'כלב', cardType: 'Variant 1' },
  'gadol-reading': { word: 'גדול', cardType: 'Reading' },
  'gadol-production': { word: 'גדול', cardType: 'Production', typed: 'גדול' },
  'gadol-listening': { word: 'גדול', cardType: 'Listening' },
  'lalechet-reading': { word: 'ללכת', cardType: 'Reading' },
  'lalechet-production': { word: 'ללכת', cardType: 'Production', typed: 'ללכת הלך' },
  'lalechet-listening': { word: 'ללכת', cardType: 'Listening' },
};

// אמא holds a recording, which its cards play, and pictures.
const IMA: Record<string, Card> = {
  'ima-reading': { word: 'אמא', cardType: 'Reading' },
  // A slip in agreement, so the back shows what the comparison marks wrong and missing.
  'ima-production': { word: 'אמא', cardType: 'Production', typed: 'אמא טוב' },
  'ima-listening': { word: 'אמא', cardType: 'Listening' },
  'ima-variant-1': { word: 'אמא', cardType: 'Variant 1' },
};

for (const [name, card] of Object.entries(STARTER_DECK)) {
  test(name, async ({ page, sandbox }) => {
    await expectCard(page, sandbox.url, name, card);
  });
}

test('kelev-production-front on a computer', async ({ page, sandbox }) => {
  await openCard(page, sandbox.url, { word: 'כלב', cardType: 'Production' }, 'front');
  await expectScreenshots(page, 'kelev-production-front', ['desktop']);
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
test('ruach-production-back, a noun of both genders', async ({ page, sandbox }) => {
  await typeWordIntoNewCard(page, 'רוח');
  await pickWiktionaryEntry(page, /^Wind, a wind/);
  await typeEnglishMeaning(page, 'wind');
  const meanings = sectionTitled(page, 'Meanings');
  for (const other of (await meanings.getByRole('checkbox').all()).slice(1)) await other.uncheck();
  await sectionTitled(page, 'Media').getByText('No image for this word').click();
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByText('Added to the deck.')).toBeVisible();

  const card = { word: 'רוח', cardType: 'Production', typed: 'רוח טובה' };
  await openCard(page, sandbox.url, card, 'back');
  await expectScreenshots(page, 'ruach-production-back', ['mobile']);
});

async function expectCard(page: Page, sandboxUrl: string, name: string, card: Card) {
  for (const side of ['front', 'back'] as const) {
    await openCard(page, sandboxUrl, card, side);
    await expectScreenshots(page, `${name}-${side}`, ['mobile']);
  }
}

async function openCard(page: Page, sandboxUrl: string, card: Card, side: 'front' | 'back') {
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
