// The pictures the site and the README show, written to `apps/docs/src/assets/showcase/`
// by `pnpm showcase`. They are crops chosen to explain, not to guard, so nothing compares them:
// rerun this when they would mislead, then reread each image's alt text against what it now shows.
//
// Everything is the sandbox's, like the gate: its notes, the Wiktionary fixture, Claude's recorded
// replies and the pictures of `tests/fixtures/media/`, which are ours to publish.
//
// *Rejected: a silent clip of a card being made, because it was awkward to play and pause on a phone,
// and a visitor couldn't skim it.*
import { fileURLToPath } from 'node:url';
import { expect, type Locator, type Page } from '@playwright/test';
import {
  attachImages,
  choosePartOfSpeech,
  openEditor,
  openNoteFromDeck,
  openSettings,
  pickWiktionaryEntry,
  saveBar,
  sectionTitled,
  typeEnglishMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { compress, fitWindowToPage } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

const SHOWCASE = fileURLToPath(new URL('../../docs/src/assets/showcase/', import.meta.url));

// Narrower than the gate's desktop, so a section's text stays large beside the site's.
const EDITOR = { width: 960, height: 800 };

test('hero', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חתול');
  await pickWiktionaryEntry(page, 'cat');
  // The top of the page as a learner first sees it, save bar and all.
  await page.setViewportSize({ width: 960, height: 1000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await save(page, 'hero');
});

test.describe('with מכונית and אוטו, two words for “car”', () => {
  test.use({ anki: { scenario: 'same-meaning' } });

  test('editor-same-meaning-hint', async ({ page }) => {
    await typeWordIntoNewCard(page, 'רכב');
    await choosePartOfSpeech(page, 'Noun');
    await typeEnglishMeaning(page, 'car');
    const hints = sectionTitled(page, 'Hints and examples');
    await hints.getByLabel('Writing hint').fill('the formal word');
    await expect(hints.getByText('Make sure your hint tells your word apart from:')).toBeVisible();
    await captureSection(hints, 'editor-same-meaning-hint');
  });
});

test('editor-other-readings', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  const hints = sectionTitled(page, 'Hints and examples');
  await expect(hints.getByText('could also be read as:')).toBeVisible();
  await captureSection(hints, 'editor-other-readings');
});

// A narrow window, whose text stays readable beside another picture on the home page, and on a phone.
const HALF = { width: 480, height: 800 };

// The narrowest window, for the home page's three steps, side by side or on a phone, and for a section
// that holds little.
const NARROW = { width: 360, height: 800 };

// The home page's three steps, each only the part of the card helper its step is about. Without a
// key, so the last step has the buttons of someone who hasn't set up Claude.
test.describe('making a card for ספר', () => {
  test.use({ anki: { scenario: 'no-claude-key' }, deviceScaleFactor: 2 });

  test.beforeEach(async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
  });

  test('step-pick-word', async ({ page }) => {
    const entries = sectionTitled(page, 'Dictionary').getByRole('button');
    await fitWindowToPage(page, NARROW);
    await saveBetween(
      page.getByText('Hebrew word, without niqqud'),
      entries.nth(1),
      'step-pick-word',
    );
  });

  test('step-grammar', async ({ page }) => {
    await pickWiktionaryEntry(page, 'book');
    await fitWindowToPage(page, NARROW);
    await saveBetween(
      page.getByRole('group', { name: /^Gender\b/ }),
      page.getByLabel('Masculine plural, with niqqud'),
      'step-grammar',
    );
  });

  test('step-add-to-deck', async ({ page }) => {
    await reviewSefer(page);
    await fitWindowToPage(page, NARROW);
    await saveBetween(saveBar(page), saveBar(page), 'step-add-to-deck');
  });
});

// The end of installing: the card helper as it first opens.
test.describe('for a new learner', () => {
  test.use({ anki: { scenario: 'new-learner' }, deviceScaleFactor: 2 });

  test('get-started-card-helper', async ({ page }) => {
    await openEditor(page);
    await page.setViewportSize({ ...HALF, height: 530 });
    await save(page, 'get-started-card-helper');
  });
});

// The guide to adding a word, which follows ספר because one spelling is several words. Without a key,
// as a new learner has none.
test.describe('the guide to adding ספר', () => {
  test.use({ anki: { scenario: 'no-claude-key' }, deviceScaleFactor: 2 });

  test.beforeEach(async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
  });

  test('guide-pick-word', async ({ page }) => {
    const entries = sectionTitled(page, 'Dictionary').getByRole('button');
    await fitWindowToPage(page, HALF);
    await saveBetween(
      page.getByText('Hebrew word, without niqqud'),
      entries.nth(2),
      'guide-pick-word',
    );
  });

  test('guide-meanings', async ({ page }) => {
    await pickWiktionaryEntry(page, 'book');
    await page.getByRole('checkbox', { name: 'book', exact: true }).check();
    await fitWindowToPage(page, HALF);
    const meanings = sectionTitled(page, 'Meanings');
    await saveBetween(meanings, meanings, 'guide-meanings');
  });

  test('guide-add-to-deck', async ({ page }) => {
    await reviewSefer(page);
    await fitWindowToPage(page, HALF);
    await saveBetween(saveBar(page), saveBar(page), 'guide-add-to-deck');
  });
});

// The rest of the guide to adding a word: a verb, and a word already in the deck.
test.describe('the guide to other words', () => {
  test.use({ anki: { scenario: 'no-claude-key' }, deviceScaleFactor: 2 });

  test('guide-preposition', async ({ page }) => {
    await typeWordIntoNewCard(page, 'חיכה');
    await pickWiktionaryEntry(page, /^to wait/);
    await typeEnglishMeaning(page, 'to wait for');
    const meanings = sectionTitled(page, 'Meanings');
    await meanings.getByRole('combobox', { name: /^Preposition/ }).selectOption('לְ־');
    await fitWindowToPage(page, HALF);
    await saveBetween(meanings, meanings, 'guide-preposition');
  });

  test('guide-already-in-deck', async ({ page }) => {
    await typeWordIntoNewCard(page, 'כלב');
    await fitWindowToPage(page, HALF);
    await saveBetween(
      page.getByText('Hebrew word, without niqqud'),
      sectionTitled(page, 'Already in the deck'),
      'guide-already-in-deck',
    );
  });

  test('guide-save-changes', async ({ page }) => {
    await openNoteFromDeck(page, 'כלב');
    await choosePartOfSpeech(page, 'Noun');
    await page.getByLabel('Example 1 in Hebrew').fill('הכלב שלי גדול ונחמד');
    await page.getByLabel('Example 1 in English').fill('My dog is big and nice');
    await saveBar(page).getByRole('button', { name: 'Save' }).click();
    await expect(saveBar(page).getByRole('button', { name: 'Save changes' })).toBeVisible();
    await fitWindowToPage(page, HALF);
    await saveBetween(saveBar(page), saveBar(page), 'guide-save-changes');
  });
});

// The page on studying, where a learner changes how long they study each day.
test.describe('the guide to studying', () => {
  test.use({ deviceScaleFactor: 2 });

  test('studying-study-time', async ({ page }) => {
    await openEditor(page);
    await openSettings(page);
    const studyTime = sectionTitled(page, 'Study time');
    await expect(studyTime).toBeVisible();
    await fitWindowToPage(page, HALF);
    await saveBetween(studyTime, studyTime, 'studying-study-time');
  });
});

// The page on recordings. The scenario's Downloads folder holds one of ספר.
test.describe('the guide to recordings', () => {
  test.use({ anki: { scenario: 'forvo-sefer' }, deviceScaleFactor: 2 });

  test('recording-forvo-link', async ({ page }) => {
    await typeWordIntoNewCard(page, 'דרך');
    await saveAudio(page, 'recording-forvo-link');
  });

  test('recording-found', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await expect(audioBox(page).getByText('Found in Downloads')).toBeVisible();
    await saveAudio(page, 'recording-found');
  });

  test('recording-attached', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await pickWiktionaryEntry(page, 'book');
    await audioBox(page)
      .getByRole('button', { name: /^Attach / })
      .click();
    await expect(audioBox(page).getByText('from Downloads')).toBeVisible();
    await saveAudio(page, 'recording-attached');
  });
});

// The page on a word's extras, without a key, as a new learner has none.
test.describe('the guide to extras', () => {
  test.use({ anki: { scenario: 'no-claude-key' }, deviceScaleFactor: 2 });

  test('extras-picture', async ({ page }) => {
    await typeWordIntoNewCard(page, 'חתול');
    await pickWiktionaryEntry(page, 'cat');
    await attachImages(page, 'Images', 'tabby-cat.jpg');
    await fitWindowToPage(page, NARROW);
    const images = page.getByRole('group', { name: 'Images', exact: true });
    await saveBetween(page.getByText('Images', { exact: true }), images, 'extras-picture');
  });

  test('extras-hint', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await pickWiktionaryEntry(page, 'book');
    await page.getByLabel('Reading hint').fill('קראתי ספר');
    const lastOtherReading = page.getByRole('listitem').filter({ hasText: 'border, frontier' });
    await expect(lastOtherReading).toBeVisible();
    await fitWindowToPage(page, HALF);
    await saveBetween(
      page.getByText('Reading hint', { exact: true }),
      lastOtherReading,
      'extras-hint',
    );
  });

  test('extras-example', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await pickWiktionaryEntry(page, 'book');
    await page.getByLabel('Example 1 in Hebrew').fill('אני קורא ספר מעניין');
    const english = page.getByLabel('Example 1 in English');
    await english.fill("I'm reading an interesting book");
    await fitWindowToPage(page, HALF);
    await saveBetween(page.locator('#label-examples'), english, 'extras-example');
  });

  test('extras-variant', async ({ page }) => {
    await typeWordIntoNewCard(page, 'שולחן');
    await pickWiktionaryEntry(page, /^table/);
    const irregular = sectionTitled(page, 'Irregular plural');
    await expect(irregular).toBeVisible();
    await fitWindowToPage(page, HALF);
    await saveBetween(irregular, irregular, 'extras-variant');
  });
});

// The page on setting up Claude, as a learner without a key sees Settings.
test.describe('with no Claude key', () => {
  test.use({ anki: { scenario: 'no-claude-key' }, deviceScaleFactor: 2 });

  test('settings-claude-key', async ({ page }) => {
    await openEditor(page);
    await openSettings(page);
    // As short as the page, with the top bar, whose “Settings” the learner has to find.
    await fitWindowToPage(page, { ...HALF, height: 1 });
    await save(page, 'settings-claude-key');
  });
});

test.describe('with Claude suggesting for ספר', () => {
  test.use({ anki: { scenario: 'claude-suggest-sefer' }, deviceScaleFactor: 2 });

  test('editor-claude-examples', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await pickWiktionaryEntry(page, 'book');
    await typeEnglishMeaning(page, 'book');
    const hints = sectionTitled(page, 'Hints and examples');
    await hints.getByRole('button', { name: 'Suggest with Claude' }).click();
    await expect(hints.getByText('Suggested').first()).toBeVisible();
    await fitWindowToPage(page, HALF);
    await saveBetween(
      page.locator('#label-examples'),
      hints.getByLabel('Example 3 in English'),
      'editor-claude-examples',
    );
  });
});

test.describe('with Claude finding a fault in כלב', () => {
  test.use({ anki: { scenario: 'claude-check-kelev' }, deviceScaleFactor: 2 });

  // One of the faults the recorded check found, which is the easiest to follow. The card helper
  // leaves out what Claude found in the fields that are blank here.
  test('editor-claude-check', async ({ page }) => {
    await openNoteFromDeck(page, 'כלב');
    await choosePartOfSpeech(page, 'Noun');
    await page.getByLabel('Example 1 in Hebrew').fill('הכלב שלי גדולה ונחמדה.');
    await page.getByLabel('Example 1 in English').fill('My dog is big and nice.');
    await saveBar(page).getByRole('button', { name: 'Check only' }).click();
    const check = saveBar(page).getByRole('region', { name: "Claude's check" });
    await expect(check.getByText('Claude found these.')).toBeVisible();
    await expect(check.getByRole('listitem')).toHaveCount(1);
    await fitWindowToPage(page, HALF);
    await saveBetween(check, check, 'editor-claude-check');
  });
});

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
  await page.getByLabel('Reading hint').fill('קראתי ספר');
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

function audioBox(page: Page): Locator {
  return page.getByRole('group', { name: 'Audio', exact: true });
}

async function saveAudio(page: Page, name: string) {
  await fitWindowToPage(page, HALF);
  // Each player shows its recording's length once it has read it.
  for (const audio of await audioBox(page).locator('audio').all()) {
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.readyState))
      .toBeGreaterThan(0);
  }
  await saveBetween(page.getByText('Audio', { exact: true }), audioBox(page), name);
}

// As far as the last look at which cards ספר will make.
async function reviewSefer(page: Page) {
  await pickWiktionaryEntry(page, 'book');
  await page.getByRole('checkbox', { name: 'book', exact: true }).check();
  await saveBar(page).getByRole('button', { name: 'Add' }).click();
  await expect(saveBar(page).getByText(/will make three cards/)).toBeVisible();
}

async function addToDeck(page: Page) {
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByText('Added to the deck.')).toBeVisible();
}

async function captureSection(section: Locator, name: string) {
  await fitWindowToPage(section.page(), EDITOR);
  await save(section, name);
}

/** Saves the page's width from the top of `first` to the bottom of `last`, with a little room. */
async function saveBetween(first: Locator, last: Locator, name: string) {
  const page = first.page();
  const window = page.viewportSize();
  const [top, bottom] = [await first.boundingBox(), await last.boundingBox()];
  if (!window || !top || !bottom) throw new Error(`Nothing to show in ${name}`);
  const margin = 7;
  const file = `${SHOWCASE}${name}.png`;
  await page.screenshot({
    path: file,
    clip: {
      x: 17,
      y: top.y - margin,
      width: window.width - 34,
      height: bottom.y + bottom.height - top.y + 2 * margin,
    },
  });
  await compress(file);
}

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
  await save(page.locator('.pair'), name);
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

async function save(target: Page | Locator, name: string) {
  const file = `${SHOWCASE}${name}.png`;
  await target.screenshot({ path: file });
  await compress(file);
}
