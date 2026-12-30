import { expect } from '@playwright/test';
import {
  attachImages,
  fixtureMediaPath,
  openEditor,
  pickWiktionaryEntry,
  saveBar,
  sectionTitled,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('empty', async ({ page }) => {
  await openEditor(page);
  await expectScreenshots(page, 'empty');
});

test.describe('with Claude suggesting for סֵפֶר', () => {
  test.use({ anki: { scenario: 'claude-suggest-sefer' } });

  test('finished-card', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await pickWiktionaryEntry(page, 'book');
    await page.getByRole('button', { name: 'Write with Claude' }).click();
    await expect(page.getByText('✓ Written by Claude')).toBeVisible();
    await attachImages(page, 'Images', 'tabby-cat.jpg');
    const audio = sectionTitled(page, 'Make your cards better').getByRole('group', {
      name: 'Audio',
    });
    await audio.locator('input[type=file]').setInputFiles(fixtureMediaPath('tone.mp3'));
    await expect
      .poll(() =>
        audio.locator('audio').evaluate((element: HTMLAudioElement) => element.readyState),
      )
      .toBeGreaterThan(0);
    await expect(saveBar(page).getByText('Still needed')).toHaveCount(0);
    // The other readings, beside the drafted hint.
    await expect(page.getByText('The card helper drafted the hint')).toBeVisible();
    // At one width, since it is long, and `empty` shows how the sections stack in a narrow window.
    await expectScreenshots(page, 'finished-card', ['desktop']);
  });
});

test('could-not-open', async ({ page }) => {
  await page.route('**/api/claude/access', (route) =>
    route.fulfill({ status: 500, json: { details: 'PermissionError at claude_key.py:57' } }),
  );
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  await expectScreenshots(page, 'could-not-open');
});
