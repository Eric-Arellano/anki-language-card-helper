import { expect, type Locator, type Page } from '@playwright/test';
import {
  addComment,
  addVariant,
  attachImages,
  openNoteFromDeck,
  pickWiktionaryEntry,
  plantKelevFaults,
  saveBar,
  typeEnglishMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots, WIDTHS } from './lib/screenshots.ts';
import { test, USER_AGENTS } from './lib/test.ts';

test('still-needed', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await typeEnglishMeaning(page, 'book');
  await expect(saveBar(page).getByText('Still needed: part of speech')).toBeVisible();
  await expectScreenshots(saveBar(page), 'still-needed');
});

test('ready', async ({ page }) => {
  await finishSefer(page);
  await expect(saveBar(page).getByText(/^Ready to add/)).toBeVisible();
  await expectScreenshots(saveBar(page), 'ready');
});

test('review', async ({ page }) => {
  await finishSefer(page);
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await expect(saveBar(page).getByText(/^Adding ספר will make three cards/)).toBeVisible();
  await expectScreenshots(saveBar(page), 'review');
});

test('review-with-listening-off', async ({ page }) => {
  await page.route('**/api/anki/card-types-off', (route) => route.fulfill({ json: ['Listening'] }));
  await finishSefer(page);
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await expect(saveBar(page).getByText(/^Adding ספר will make two cards/)).toBeVisible();
  await expectScreenshots(saveBar(page), 'review-with-listening-off');
});

test.describe('with nothing set up in Anki', () => {
  test.use({ anki: { scenario: 'nothing-set-up' } });

  test('review-first-word-then-added', async ({ page }) => {
    await finishSefer(page);
    await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
    await expect(saveBar(page).getByText(/^This is your first word/)).toBeVisible();
    await expectScreenshots(saveBar(page), 'review-first-word');
    // The add-on makes the deck and the note type, so the word lands.
    await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
    await expect(saveBar(page).getByText('Added to the deck.')).toBeVisible();
    await expect(saveBar(page).getByText('Ready to study?')).toBeVisible();
    await expectScreenshots(saveBar(page), 'added-first-word');
  });
});

test('added', async ({ page }) => {
  await finishSefer(page);
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByText('Added to the deck.')).toBeVisible();
  await expectScreenshots(saveBar(page), 'added');
});

test('next-word-after-an-edit', async ({ page }) => {
  await finishSefer(page);
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByText('Added to the deck.')).toBeVisible();
  await typeEnglishMeaning(page, 'book, volume');
  await saveBar(page).getByRole('button', { name: 'Next word' }).click();
  await expect(saveBar(page).getByRole('button', { name: 'Replace and start' })).toBeVisible();
  await expectScreenshots(saveBar(page), 'next-word-after-an-edit');
});

test('duplicate', async ({ page }) => {
  // The samples hold כלב already.
  await typeWordIntoNewCard(page, 'כלב');
  await pickWiktionaryEntry(page, /^dog \(the species/);
  await typeEnglishMeaning(page, 'dog');
  await attachImages(page, 'Images', 'dog-on-a-beach.jpg');
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByRole('button', { name: 'Add anyway' })).toBeVisible();
  await expectScreenshots(saveBar(page), 'duplicate');
});

test('no-changes', async ({ page }) => {
  await openKelev(page);
  await expect(saveBar(page).getByText('No changes to save.')).toBeVisible();
  await expectScreenshots(saveBar(page), 'no-changes');
});

test('will-change', async ({ page }) => {
  await openKelev(page);
  await typeEnglishMeaning(page, 'dog, hound');
  await expect(saveBar(page).getByText('Will change: Meanings')).toBeVisible();
  await expectScreenshots(saveBar(page), 'will-change');
});

test('review-changes', async ({ page }) => {
  await openKelev(page);
  await typeEnglishMeaning(page, 'dog, hound');
  await saveBar(page).getByRole('button', { name: 'Save without check' }).click();
  await expect(saveBar(page).getByText('Saving will change these fields in Anki:')).toBeVisible();
  await expectScreenshots(saveBar(page), 'review-changes');
});

test('saved', async ({ page }) => {
  await openKelev(page);
  await typeEnglishMeaning(page, 'dog, hound');
  await saveBar(page).getByRole('button', { name: 'Save without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Save changes' }).click();
  await expect(saveBar(page).getByText('Saved to Anki.')).toBeVisible();
  await expectScreenshots(saveBar(page), 'saved');
});

test('changed-in-anki', async ({ page, context }) => {
  // The same note saved from another tab since this one loaded it.
  const other = await context.newPage();
  await openKelev(other);
  await openKelev(page);
  await saveMeaning(other, 'dog, hound');
  await saveMeaning(page, 'dog, canine');
  await expect(saveBar(page).getByRole('button', { name: 'Load again' })).toBeVisible();
  await expectScreenshots(saveBar(page), 'changed-in-anki');
});

test.describe('with Claude off', () => {
  test.use({ anki: { scenario: 'no-claude-key' } });

  test('ready-without-claude', async ({ page }) => {
    await finishSefer(page);
    await expectScreenshots(saveBar(page), 'ready-without-claude');
  });

  // The sample גדול has a hint for remembering, and no comment, variant or image.
  test('review-changes-each-kind', async ({ page }) => {
    await openNoteFromDeck(page, 'גדול');
    await typeEnglishMeaning(page, 'big');
    await page.getByLabel('Writing hint').fill('');
    await addComment(page);
    await page
      .getByRole('textbox', { name: 'Comments', exact: true })
      .fill('Comes after the noun it describes.');
    await addVariant(page);
    await page.getByRole('textbox', { name: 'Variant 1: English prompt' }).fill('big (feminine)');
    await page
      .getByRole('textbox', { name: 'Variant 1: Hebrew answer, with niqqud' })
      .fill('גְּדוֹלָה');
    await saveBar(page).getByRole('button', { name: 'Save' }).click();
    await expect(
      saveBar(page).getByText('Saving will also make one card: Variant 1.'),
    ).toBeVisible();
    await expectScreenshots(saveBar(page), 'review-changes-each-kind');
  });
});

test.describe('on Windows', () => {
  test.use({ userAgent: USER_AGENTS.windows });

  test('ready-on-windows', async ({ page }) => {
    await finishSefer(page);
    await expect(saveBar(page).getByText('Ctrl+Enter')).toBeVisible();
    await expectScreenshots(saveBar(page), 'ready-on-windows');
  });
});

test.describe('with Claude finding faults in כלב', () => {
  test.use({ anki: { scenario: 'claude-check-kelev' } });

  test('claude-findings', async ({ page }) => {
    await plantKelevFaults(page);
    await saveBar(page).getByRole('button', { name: 'Check only' }).click();
    await expect(saveBar(page).getByText('Claude found these.')).toBeVisible();
    await expectScreenshots(saveBar(page), 'claude-findings');
  });

  test('review-changes-with-claude-findings', async ({ page }) => {
    await plantKelevFaults(page);
    await saveBar(page).getByRole('button', { name: 'Check and save' }).click();
    await expect(saveBar(page).getByText('Claude found these.')).toBeVisible();
    await expectScreenshots(saveBar(page), 'review-changes-with-claude-findings');
  });

  test('claude-check-outdated', async ({ page }) => {
    await plantKelevFaults(page);
    await saveBar(page).getByRole('button', { name: 'Check and save' }).click();
    await expect(saveBar(page).getByText('Claude found these.')).toBeVisible();
    await typeEnglishMeaning(page, 'dog, hound');
    await expect(
      saveBar(page).getByText('You changed this word after Claude checked it.'),
    ).toBeVisible();
    await expectScreenshots(saveBar(page), 'claude-check-outdated');
  });
});

test('anki-refused', async ({ page }) => {
  await page.route('**/api/anki/notes', (route) =>
    route.fulfill({ status: 502, json: { details: 'AnkiConnect refused addNote' } }),
  );
  await finishSefer(page);
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByRole('alert')).toBeVisible();
  await expectScreenshots(saveBar(page), 'anki-refused');
});

test.describe('with Anthropic refusing the API key', () => {
  test.use({ anki: { scenario: 'claude-key-refused' } });

  test('claude-check-failed', async ({ page }) => {
    await finishSefer(page);
    await saveBar(page).getByRole('button', { name: 'Check and add' }).click();
    await expect(saveBar(page).getByText("Claude couldn't check this word")).toBeVisible();
    await expectScreenshots(saveBar(page), 'claude-check-failed');
  });
});

test.describe('with the Anthropic account at its spend limit', () => {
  test.use({ anki: { scenario: 'claude-spend-limit' } });

  test('claude-check-spend-limit', async ({ page }) => {
    await finishSefer(page);
    await saveBar(page).getByRole('button', { name: 'Check and add' }).click();
    await expect(saveBar(page).getByText("Claude couldn't check this word")).toBeVisible();
    await expectScreenshots(saveBar(page), 'claude-check-spend-limit');
  });
});

test.describe('with the Hebrew note type renamed in Anki', () => {
  test.use({ anki: { scenario: 'renamed-note-type' } });

  // The header says why, once, and the buttons carry it as their title.
  test('blocked-by-anki', async ({ page }) => {
    await finishSefer(page);
    await expect(saveBar(page).getByRole('button', { name: 'Check and add' })).toBeDisabled();
    await expectScreenshots(saveBar(page), 'blocked-by-anki');
  });
});

/** A new card for סֵפֶר with every starred input filled. */
async function finishSefer(page: Page) {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await typeEnglishMeaning(page, 'book');
  await attachImages(page, 'Images', 'tabby-cat.jpg');
  await expect(saveBar(page).getByText('Still needed')).toHaveCount(0);
  // It moves everything below it, the save bar included.
  await expect(page.getByText('could also be read as:')).toBeVisible();
}

async function openKelev(page: Page) {
  await openNoteFromDeck(page, 'כלב');
}

async function saveMeaning(page: Page, meaning: string) {
  await typeEnglishMeaning(page, meaning);
  await saveBar(page).getByRole('button', { name: 'Save without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Save changes' }).click();
}

// The bar can fill most of a narrow window during a review, so a name in it must bring its field
// into what the bar leaves of the window.
test.describe('in a narrow window', () => {
  test.use({ viewport: WIDTHS.mobile });

  test('a name in Still needed moves to its input', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await typeEnglishMeaning(page, 'book');
    const firstChip = page.getByRole('radio', { name: 'Noun' });
    await saveBar(page).getByRole('link', { name: 'part of speech' }).click();
    await expect(firstChip).toBeFocused();
    await expectAboveSaveBar(page, firstChip);
  });

  test.describe('with Claude finding faults in כלב', () => {
    test.use({ anki: { scenario: 'claude-check-kelev' } });

    test("a field named in Claude's findings moves to it, above the review", async ({ page }) => {
      await plantKelevFaults(page);
      await saveBar(page).getByRole('button', { name: 'Check and save' }).click();
      await expect(saveBar(page).getByText('Claude found these.')).toBeVisible();
      const hint = page.getByRole('textbox', { name: 'Writing hint' });
      await saveBar(page).getByRole('link', { name: 'Writing hint' }).click();
      await expect(hint).toBeFocused();
      await expectAboveSaveBar(page, hint);
    });
  });
});

async function expectAboveSaveBar(page: Page, target: Locator) {
  // Once a smooth scroll, if the browser chose one, has come to rest.
  await expect
    .poll(async () => {
      const [box, bar] = await Promise.all([target.boundingBox(), saveBar(page).boundingBox()]);
      return box !== null && bar !== null && box.y >= 0 && box.y + box.height <= bar.y;
    })
    .toBe(true);
}
