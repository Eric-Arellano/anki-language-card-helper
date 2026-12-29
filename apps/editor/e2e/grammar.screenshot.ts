import { expect, type Page } from '@playwright/test';
import {
  choosePartOfSpeech,
  openNoteFromDeck,
  pickWiktionaryEntry,
  sectionTitled,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('noun-with-feminine', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חתול');
  await pickWiktionaryEntry(page, 'cat');
  await expectScreenshots(grammar(page), 'noun-with-feminine');
});

test('noun-only-plural', async ({ page }) => {
  await typeWordIntoNewCard(page, 'מים');
  await pickWiktionaryEntry(page, /water/);
  await expectScreenshots(grammar(page), 'noun-only-plural');
});

test('irregular-plural', async ({ page }) => {
  await typeWordIntoNewCard(page, 'עיר');
  await pickWiktionaryEntry(page, 'city');
  await expect(page.getByText('A variant card could quiz you on this plural.')).toBeVisible();
  await expectScreenshots(sectionTitled(page, 'Irregular plural'), 'irregular-plural');
});

test('letters-differ', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await choosePartOfSpeech(page, 'Noun');
  await page.getByLabel('Hebrew word, with niqqud').fill('סֵפֶל');
  await page.getByLabel('Root, like').fill('sfr');
  await expect(page.getByText("doesn't have the same letters as")).toBeVisible();
  await expectScreenshots(
    [form(page, 'Hebrew word, with niqqud'), form(page, 'Root, like')],
    'letters-differ',
  );
});

test('verb', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חיכה');
  await pickWiktionaryEntry(page, /^to wait/);
  await expectScreenshots(grammar(page), 'verb');
});

test('verb-without-infinitive', async ({ page }) => {
  await typeWordIntoNewCard(page, 'דובר');
  await pickWiktionaryEntry(page, 'to be spoken');
  await expectScreenshots(grammar(page), 'verb-without-infinitive');
});

test('adjective', async ({ page }) => {
  await typeWordIntoNewCard(page, 'אחר');
  await pickWiktionaryEntry(page, /^other/);
  await expectScreenshots(grammar(page), 'adjective');
});

test('changes-to-a-note', async ({ page }) => {
  await openNoteFromDeck(page, 'כלב');
  await grammar(page).getByText('Feminine', { exact: true }).click();
  await page.getByLabel('Root, like').fill('כלב');
  await expect(grammar(page).getByText('Was “Masculine”')).toBeVisible();
  await expectScreenshots(grammar(page), 'changes-to-a-note');
});

test('wiktionary-has-choices', async ({ page }) => {
  // Wiktionary gives כנף a plural and a dual.
  await typeWordIntoNewCard(page, 'כנף');
  await pickWiktionaryEntry(page, '(zootomy) wing');
  await expect(grammar(page).getByText('Wiktionary has').first()).toBeVisible();
  await expectScreenshots(form(page, 'Plural, with niqqud'), 'wiktionary-has-choices');
});

test.describe('with values typed in Anki that no chip offers', () => {
  test.use({ anki: { scenario: 'typed-in-anki' } });

  test('unoffered-gender', async ({ page }) => {
    await openNoteFromDeck(page, 'כלב');
    await expect(grammar(page).getByText('Anki has “masculine” here')).toBeVisible();
    await expectScreenshots(
      grammar(page).getByRole('group', { name: /^Gender\b/ }),
      'unoffered-gender',
    );
  });

  test('unoffered-binyan', async ({ page }) => {
    await openNoteFromDeck(page, 'ללכת');
    await expect(grammar(page).getByText('Anki has “פעל” here')).toBeVisible();
    await expectScreenshots(form(page, 'Binyan'), 'unoffered-binyan');
  });
});

function grammar(page: Page) {
  return sectionTitled(page, 'Grammar');
}

// One input of the row of forms, with what the editor says under it.
function form(page: Page, label: string) {
  return grammar(page)
    .locator('.forms-row > *')
    .filter({ has: page.getByLabel(label) });
}
