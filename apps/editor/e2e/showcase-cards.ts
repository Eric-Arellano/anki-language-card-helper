// The site's pictures of the cards, each as Anki renders it, taken by `pnpm showcase`.
import { expect, type Page } from '@playwright/test';
import {
  addToDeck,
  choosePartOfSpeech,
  pickWiktionaryEntry,
  sectionTitled,
  typeEnglishMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { savePicture } from './lib/site-pictures.ts';
import { test } from './lib/test.ts';

test('card-reading', async ({ page, sandbox }) => {
  await captureCard(page, sandbox.url, 'card-reading', { word: 'כלב', cardType: 'Reading' });
});

test('card-writing-noun', async ({ page, sandbox }) => {
  await captureCard(page, sandbox.url, 'card-writing-noun', {
    word: 'כלב',
    cardType: 'Writing',
    typed: 'כלב טוב',
  });
});

test('card-listening', async ({ page, sandbox }) => {
  await captureCard(page, sandbox.url, 'card-listening', { word: 'כלב', cardType: 'Listening' });
});

// The samples hold none of the words below, so each is added in the editor first, as a learner
// would.
test('card-writing-verb', async ({ page, sandbox }) => {
  await typeWordIntoNewCard(page, 'חיכה');
  await pickWiktionaryEntry(page, /^to wait/);
  await typeEnglishMeaning(page, 'to wait for');
  await sectionTitled(page, 'Meanings')
    .getByRole('combobox', { name: /^Preposition/ })
    .selectOption('לְ־');
  await page.getByLabel('Example 1 in Hebrew').fill('אני מחכה לאוטובוס.');
  await page.getByLabel('Example 1 in English').fill("I'm waiting for the bus.");
  await addToDeck(page);
  await captureCard(page, sandbox.url, 'card-writing-verb', {
    word: 'לחכות',
    cardType: 'Writing',
    typed: 'לחכות חיכה',
  });
});

test('card-variant', async ({ page, sandbox }) => {
  await typeWordIntoNewCard(page, 'שולחן');
  await pickWiktionaryEntry(page, /^table/);
  await typeEnglishMeaning(page, 'table');
  await page.getByRole('button', { name: /^Use .+ as Variant 1$/ }).click();
  await addToDeck(page);
  await captureCard(page, sandbox.url, 'card-variant', { word: 'שולחן', cardType: 'Variant 1' });
});

test('card-reading-homograph', async ({ page, sandbox }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await typeEnglishMeaning(page, 'book');
  await expect(page.getByText('could also be read as:')).toBeVisible();
  await addToDeck(page);
  await captureCard(page, sandbox.url, 'card-reading-homograph', {
    word: 'ספר',
    cardType: 'Reading',
  });
});

test('card-writing-feminine', async ({ page, sandbox }) => {
  await typeWordIntoNewCard(page, 'עיר');
  await pickWiktionaryEntry(page, 'city');
  await typeEnglishMeaning(page, 'city');
  await addToDeck(page);
  await captureCard(page, sandbox.url, 'card-writing-feminine', {
    word: 'עיר',
    cardType: 'Writing',
    typed: 'עיר טובה',
  });
});

test.describe('with אוטו, another word for “car”', () => {
  test.use({ anki: { scenario: 'same-meaning' } });

  test('card-writing-other-word', async ({ page, sandbox }) => {
    await typeWordIntoNewCard(page, 'רכב');
    await typeEnglishMeaning(page, 'car');
    await choosePartOfSpeech(page, 'Noun');
    await page.getByText('Masculine', { exact: true }).click();
    await page.getByLabel('Hebrew word, with niqqud').fill('רֶכֶב');
    await addToDeck(page);
    await captureCard(page, sandbox.url, 'card-writing-other-word', {
      word: 'רכב',
      cardType: 'Writing',
      typed: 'רכב טוב',
    });
  });
});

type Card = {
  // The note's Word, which names it in the sandbox.
  word: string;
  cardType: string;
  // What the learner types into a Writing card's box, which the back compares with Answer.
  typed?: string;
};

// The card's front and back side by side, each as the sandbox renders it at a phone's width.
async function captureCard(page: Page, sandboxUrl: string, name: string, card: Card) {
  // On the sandbox's own origin, so the page can measure each side's frame.
  await page.goto(cardUrl(sandboxUrl, card, 'front'));
  await page.setViewportSize({ width: 944, height: 800 });
  await page.setContent(`<!doctype html>
<style>
  body { margin: 0; background: #e5e5e5; }
  .pair { display: flex; gap: 16px; padding: 16px; align-items: flex-start; }
  figure { margin: 0; width: 448px; }
  figcaption { font: 600 13px system-ui, sans-serif; color: #555; margin: 0 0 6px 4px;
    text-transform: uppercase; letter-spacing: .05em; }
  iframe { display: block; width: 100%; border: 0; border-radius: 10px;
    box-shadow: 0 1px 3px rgba(0,0,0,.15); background: white; }
</style>
<div class="pair">
  <figure><figcaption>Front</figcaption><iframe src="${cardUrl(sandboxUrl, card, 'front')}"></iframe></figure>
  <figure><figcaption>Back</figcaption><iframe src="${cardUrl(sandboxUrl, card, 'back')}"></iframe></figure>
</div>`);
  for (const frame of await page.locator('iframe').all()) {
    const content = frame.contentFrame();
    await content.locator('#qa').waitFor();
    // Every picture drawn before the frame is measured. The note type's Styling caps a picture at a
    // fixed height, so a frame grown to fit its card doesn't grow the picture with it.
    await content
      .locator('body')
      .evaluate(() => Promise.all(Array.from(document.images).map((image) => image.decode())));
    await frame.evaluate((element: HTMLIFrameElement) => {
      const root = element.contentDocument?.documentElement;
      if (root) element.style.height = `${root.scrollHeight}px`;
    });
  }
  await savePicture(page.locator('.pair'), name);
}

function cardUrl(sandboxUrl: string, card: Card, side: 'front' | 'back'): string {
  const query = new URLSearchParams({
    word: card.word,
    card: card.cardType,
    side,
    typed: card.typed ?? '',
  });
  return `${sandboxUrl}/sandbox/card?${query}`;
}
