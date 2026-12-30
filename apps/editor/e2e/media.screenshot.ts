import { expect, type Locator, type Page } from '@playwright/test';
import {
  attachImages,
  betterCardsRow,
  choosePartOfSpeech,
  fixtureMediaPath,
  openNoteFromDeck,
  pickWiktionaryEntry,
  sectionTitled,
  typeEnglishMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test, USER_AGENTS } from './lib/test.ts';

test('images', async ({ page }) => {
  await startSefer(page);
  await attachImages(page, 'Images', 'tabby-cat.jpg', 'dirt-road.jpg');
  await expectScreenshots(betterCardsRow(page, 'Images'), 'images');
});

// Without niqqud, ספר is read as a book, a barber, counting and a border.
test.describe('with a recording of ספר in Downloads', () => {
  test.use({ anki: { scenario: 'forvo-sefer' } });

  test('homograph-recording-found-before-niqqud', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await expect(
      media(page).getByText('Attach one only if it says the word you mean'),
    ).toBeVisible();
    await expectLoaded(media(page).locator('audio'));
    await expectScreenshots(
      betterCardsRow(page, 'Audio'),
      'homograph-recording-found-before-niqqud',
    );
  });

  test('homograph-recording-found', async ({ page }) => {
    await startSefer(page);
    await expect(media(page).getByText('Attach a recording only if it says')).toBeVisible();
    await expectLoaded(media(page).locator('audio'));
    await expectScreenshots(betterCardsRow(page, 'Audio'), 'homograph-recording-found');
  });

  test('homograph-recording-attached', async ({ page }) => {
    await startSefer(page);
    await media(page)
      .getByRole('button', { name: /^Attach / })
      .click();
    await expect(media(page).getByText('from Downloads')).toBeVisible();
    await expectLoaded(media(page).locator('audio'));
    await expectScreenshots(betterCardsRow(page, 'Audio'), 'homograph-recording-attached');
  });
});

test.describe('with a Hebrew voice on the computer', () => {
  // The container's browser has none.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      speechSynthesis.getVoices = () => [
        {
          name: 'Carmit (Enhanced)',
          lang: 'he-IL',
          localService: true,
          default: false,
          voiceURI: 'Carmit (Enhanced)',
        },
      ];
    });
  });

  test('listen-button-ready', async ({ page }) => {
    await startSefer(page);
    await expect(media(page).getByRole('button', { name: 'Listen' })).toBeEnabled();
    await expectScreenshots(betterCardsRow(page, 'Audio'), 'listen-button-ready');
  });

  test('word-without-niqqud', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await expect(media(page).getByText('To get a Listening card too')).toBeVisible();
    await expectScreenshots(betterCardsRow(page, 'Audio'), 'word-without-niqqud');
  });

  test('verb-without-recordings', async ({ page }) => {
    await startLalechet(page);
    await page.getByLabel('Infinitive, with niqqud').fill('לָלֶכֶת');
    await page.getByLabel('Past for “he”, with niqqud').fill('הָלַךְ');
    await expect(media(page).getByRole('button', { name: 'Listen' })).toBeEnabled();
    await expectScreenshots(
      [betterCardsRow(page, 'Infinitive audio'), betterCardsRow(page, 'Past audio')],
      'verb-without-recordings',
    );
  });

  test('past-recording-only', async ({ page }) => {
    await startLalechet(page);
    const past = box(page, 'Past audio');
    await past.locator('input[type=file]').setInputFiles(fixtureMediaPath('tone.mp3'));
    await expectLoaded(past.locator('audio'));
    await expectScreenshots(
      [betterCardsRow(page, 'Infinitive audio'), betterCardsRow(page, 'Past audio')],
      'past-recording-only',
    );
  });
});

test('recording', async ({ page }) => {
  await startSefer(page);
  await box(page, 'Audio').locator('input[type=file]').setInputFiles(fixtureMediaPath('tone.mp3'));
  await expectLoaded(box(page, 'Audio').locator('audio'));
  await expectScreenshots(betterCardsRow(page, 'Audio'), 'recording');
});

test('recording-refused', async ({ page }) => {
  await startSefer(page);
  // Only its name and type matter: the editor refuses any audio but MP3 before reading it.
  await box(page, 'Audio')
    .locator('input[type=file]')
    .setInputFiles({ name: 'sefer.wav', mimeType: 'audio/wav', buffer: Buffer.from('') });
  await expect(media(page).getByText('only takes MP3 recordings')).toBeVisible();
  await expectScreenshots(betterCardsRow(page, 'Audio'), 'recording-refused');
});

test.describe('on Windows', () => {
  test.use({ userAgent: USER_AGENTS.windows });

  // Focus in the Images widget is where a paste lands.
  test('paste-here-on-windows', async ({ page }) => {
    await startSefer(page);
    await box(page, 'Images').locator('input[type=file]').focus();
    await expect(box(page, 'Images').getByText('Ctrl+V')).toBeVisible();
    await expectScreenshots(betterCardsRow(page, 'Images'), 'paste-here-on-windows');
  });
});

test.describe('with a אמא note holding a picture and a recording', () => {
  test.use({ anki: { scenario: 'two-examples' } });

  test('changes-to-a-note', async ({ page }) => {
    await openNoteFromDeck(page, 'אמא');
    await box(page, 'Images').getByRole('button', { name: 'Remove image 1' }).click();
    await media(page).getByRole('button', { name: 'Remove audio' }).click();
    await expect(media(page).getByText('Cleared. Was').first()).toBeVisible();
    await expectScreenshots(
      [betterCardsRow(page, 'Images'), betterCardsRow(page, 'Audio')],
      'changes-to-a-note',
    );
  });
});

test.describe('with recordings of ללכת and הלך in Downloads', () => {
  test.use({ anki: { scenario: 'forvo-lalechet' } });

  test('found-in-downloads', async ({ page }) => {
    await startLalechet(page);
    await expect(media(page).getByText('from Downloads')).toHaveCount(2);
    for (const audio of await media(page).locator('audio').all()) await expectLoaded(audio);
    await expectScreenshots(
      [betterCardsRow(page, 'Infinitive audio'), betterCardsRow(page, 'Past audio')],
      'found-in-downloads',
    );
  });
});

async function startSefer(page: Page) {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await typeEnglishMeaning(page, 'book');
}

async function startLalechet(page: Page) {
  await typeWordIntoNewCard(page, 'ללכת');
  await choosePartOfSpeech(page, 'Verb');
  await page.getByLabel('Past for “he”, without niqqud').fill('הלך');
}

// Its controls show the recording's length once they have read it.
async function expectLoaded(audio: Locator) {
  await expect
    .poll(() => audio.evaluate((element: HTMLAudioElement) => element.readyState))
    .toBeGreaterThan(0);
}

function media(page: Page) {
  return sectionTitled(page, 'Make your cards better');
}

type Label = 'Images' | 'Audio' | 'Infinitive audio' | 'Past audio';

function box(page: Page, label: Label) {
  return media(page).getByRole('group', { name: label, exact: true });
}
