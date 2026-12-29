import { expect, type Page } from '@playwright/test';
import {
  choosePartOfSpeech,
  openEditor,
  openNoteFromDeck,
  pickWiktionaryEntry,
  refuseClipboard,
  sectionTitled,
  typeEnglishMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test.describe('with nothing set up in Anki', () => {
  test.use({ anki: { scenario: 'nothing-set-up' } });

  test('first-word', async ({ page }) => {
    await openEditor(page);
    await expect(wordSection(page).getByText(/^Type a Hebrew word you want/)).toBeVisible();
    await expectScreenshots(wordSection(page), 'first-word');
  });
});

test('dictionary-choices', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await expect(page.getByText('Pick one to start from Wiktionary.')).toBeVisible();
  await expect(page.getByText('Not in the deck yet.')).toBeVisible();
  await expectScreenshots(sectionTitled(page, 'Dictionary'), 'dictionary-choices');
});

test('possible-match', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חיתולה');
  await expect(page.getByText('Did you mean one of these?')).toBeVisible();
  await expectScreenshots(sectionTitled(page, 'Dictionary'), 'possible-match');
});

test('infinitive-choices', async ({ page }) => {
  await typeWordIntoNewCard(page, 'אמר');
  await pickWiktionaryEntry(page, 'to say, tell');
  await expect(wordSection(page).getByText(/Choose one:/)).toBeVisible();
  await expectScreenshots(wordInput(page), 'infinitive-choices');
});

test('infinitive-chosen', async ({ page }) => {
  await typeWordIntoNewCard(page, 'אמר');
  await pickWiktionaryEntry(page, 'to say, tell');
  await wordSection(page).getByRole('button', { name: 'לוֹמַר' }).click();
  await expect(page.getByLabel('Infinitive, without niqqud', { exact: true })).toHaveValue('לומר');
  await expect(wordSection(page).getByText('Not in the deck yet.')).toBeVisible();
  await expectScreenshots(wordInput(page), 'infinitive-chosen');
});

test('no-entry', async ({ page }) => {
  await typeWordIntoNewCard(page, 'קרינג׳י');
  await expect(page.getByText('Wiktionary has no entry for')).toBeVisible();
  await expectScreenshots(sectionTitled(page, 'Dictionary'), 'no-entry');
});

test('english-letters', async ({ page }) => {
  // No search runs, so `typeWordIntoNewCard` would wait for an answer that never comes.
  await openEditor(page);
  await page.getByLabel('Hebrew word, without niqqud', { exact: true }).fill('kelev');
  await expect(page.getByText('Type the word in Hebrew letters')).toBeVisible();
  await expectScreenshots(page.getByText('Type the word in Hebrew letters'), 'english-letters');
});

test('entry-picked', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await expectScreenshots(wordSection(page), 'entry-picked');
});

test('already-in-deck', async ({ page }) => {
  // The samples hold כלב.
  await typeWordIntoNewCard(page, 'כלב');
  await expect(page.getByText('Already in your deck: edit it instead?')).toBeVisible();
  await expect(page.getByText('Pick one to start from Wiktionary.')).toBeVisible();
  await expectScreenshots(wordSection(page), 'already-in-deck');
});

test('replace-what-you-typed', async ({ page }) => {
  await typeWordIntoNewCard(page, 'כלב');
  await typeEnglishMeaning(page, 'dog');
  await wordSection(page).getByRole('button').filter({ hasText: 'Edit' }).click();
  await expect(page.getByText("would replace what you've typed here")).toBeVisible();
  await expectScreenshots(sectionTitled(page, 'Already in the deck'), 'replace-what-you-typed');
});

test('same-root', async ({ page }) => {
  // The samples hold ללכת, whose root is ה־ל־ך.
  await typeWordIntoNewCard(page, 'הליכה');
  await choosePartOfSpeech(page, 'Noun');
  await page.getByLabel('Root, like').fill('הלך');
  await expect(page.getByText('Same root')).toBeVisible();
  await expectScreenshots(sectionTitled(page, 'Already in the deck'), 'same-root');
});

test.describe('with notes whose word holds בית', () => {
  test.use({ anki: { scenario: 'bayit' } });

  test('related-words', async ({ page }) => {
    await typeWordIntoNewCard(page, 'בית');
    await expect(page.getByText('Related words')).toBeVisible();
    await expectScreenshots(sectionTitled(page, 'Already in the deck'), 'related-words');
  });
});

test('editing', async ({ page }) => {
  await openNoteFromDeck(page, 'כלב');
  await expect(page.getByText(/^Fill blanks from Wiktionary/)).toBeVisible();
  await expectScreenshots(sectionTitled(page, 'Dictionary'), 'editing');
});

test.describe('with notes from before the part of speech was a field', () => {
  test.use({ anki: { scenario: 'claude-check-kelev' } });

  test('editing-without-part-of-speech', async ({ page }) => {
    await openNoteFromDeck(page, 'כלב');
    await expect(
      page.getByText('Picking an entry keeps everything already filled in.'),
    ).toBeVisible();
    await expectScreenshots(sectionTitled(page, 'Dictionary'), 'editing-without-part-of-speech');
  });
});

test('part-of-speech-help', async ({ page }) => {
  await openEditor(page);
  const help = wordSection(page).locator('details').filter({ hasText: 'Which part of speech?' });
  await help.locator('summary').click();
  await expectScreenshots(help, 'part-of-speech-help');
});

test.describe('with a part of speech typed in Anki that no chip offers', () => {
  test.use({ anki: { scenario: 'typed-in-anki' } });

  test('unoffered-part-of-speech', async ({ page }) => {
    await openNoteFromDeck(page, 'גדול');
    await expect(page.getByText('Anki has “adj” here')).toBeVisible();
    await expectScreenshots(
      wordSection(page).getByRole('group', { name: /^Part of speech\b/ }),
      'unoffered-part-of-speech',
    );
  });
});

test.describe('without the dictionary index', () => {
  test.use({ anki: { scenario: 'no-dictionary-index' } });

  test('no-dictionary-index', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await expect(wordSection(page).getByRole('alert')).toBeVisible();
    await expectScreenshots(sectionTitled(page, 'Dictionary'), 'no-dictionary-index');
  });

  test('no-dictionary-index-details-without-clipboard', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await refuseClipboard(page);
    await wordSection(page).getByRole('button', { name: 'Copy details' }).click();
    await expect(wordSection(page).getByText('has no dictionary index')).toBeVisible();
    await expectScreenshots(
      sectionTitled(page, 'Dictionary'),
      'no-dictionary-index-details-without-clipboard',
    );
  });
});

function wordSection(page: Page) {
  return sectionTitled(page, 'Word');
}

// With Wiktionary's choices for it.
function wordInput(page: Page) {
  return wordSection(page)
    .locator('.content-start')
    .filter({ has: page.getByLabel('Infinitive, without niqqud', { exact: true }) })
    .first();
}
