import { expect, type Page } from '@playwright/test';
import {
  attachImages,
  editorHeader,
  openEditor,
  openNoteFromDeck,
  pickWiktionaryEntry,
  refuseClipboard,
  saveBar,
  typeEnglishMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test.describe('with the Hebrew deck renamed in Anki', () => {
  test.use({ anki: { scenario: 'renamed-deck' } });

  test('anki-has-no-hebrew-deck', async ({ page }) => {
    await expectAnkiProblem(page, 'anki-has-no-hebrew-deck');
  });
});

test.describe('with the Hebrew note type renamed in Anki', () => {
  test.use({ anki: { scenario: 'renamed-note-type' } });

  test('anki-has-no-hebrew-note-type', async ({ page }) => {
    await expectAnkiProblem(page, 'anki-has-no-hebrew-note-type');
  });
});

test.describe('with a field of the Hebrew note type renamed in Anki', () => {
  test.use({ anki: { scenario: 'renamed-field' } });

  test('anki-fields-disagree', async ({ page }) => {
    await expectAnkiProblem(page, 'anki-fields-disagree');
  });

  test('anki-fields-disagree-details-without-clipboard', async ({ page }) => {
    await openEditor(page);
    await refuseClipboard(page);
    await editorHeader(page).getByRole('button', { name: 'Copy details' }).click();
    await expect(editorHeader(page).getByText('disagree on fields')).toBeVisible();
    await expectScreenshots(editorHeader(page), 'anki-fields-disagree-details-without-clipboard');
  });
});

test.describe('with Claude off', () => {
  test.use({ anki: { scenario: 'no-claude-key' } });

  test('without-claude', async ({ page }) => {
    await openEditor(page);
    await expectScreenshots(editorHeader(page), 'without-claude');
  });
});

for (const { situation, scenario, status } of [
  {
    situation: 'the Anthropic account at its spend limit',
    scenario: 'claude-spend-limit',
    status: 'reached its spend limit',
  },
  {
    situation: 'the Anthropic account past its tier’s monthly cap',
    scenario: 'claude-spend-cap',
    status: 'Claude is back next month',
  },
  {
    situation: 'the Anthropic account out of credit',
    scenario: 'claude-no-credit',
    status: 'is out of credit',
  },
  {
    situation: 'Anthropic refusing the API key',
    scenario: 'claude-key-refused',
    status: 'refused the key this app uses. Adding',
  },
]) {
  test.describe(`with ${situation}`, () => {
    test.use({ anki: { scenario } });

    test(scenario, async ({ page }) => {
      await typeWordIntoNewCard(page, 'ספר');
      await pickWiktionaryEntry(page, 'book');
      await typeEnglishMeaning(page, 'book');
      await attachImages(page, 'Images', 'tabby-cat.jpg');
      await saveBar(page).getByRole('button', { name: 'Check and add' }).click();
      await expect(editorHeader(page).getByText(status)).toBeVisible();
      await expectScreenshots(editorHeader(page), scenario);
    });
  });
}

test('editing', async ({ page }) => {
  await openNoteFromDeck(page, 'כלב');
  await expectScreenshots(editorHeader(page), 'editing');
});

test('asks-before-new-word', async ({ page }) => {
  await openNoteFromDeck(page, 'כלב');
  await typeEnglishMeaning(page, 'hound');
  await editorHeader(page).getByRole('button', { name: 'Start a new word' }).click();
  await expectScreenshots(editorHeader(page), 'asks-before-new-word');
});

async function expectAnkiProblem(page: Page, name: string) {
  await openEditor(page);
  await expect(editorHeader(page).getByRole('alert')).toBeVisible();
  await expectScreenshots(editorHeader(page), name);
}
