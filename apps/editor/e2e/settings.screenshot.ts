import { expect, type Page } from '@playwright/test';
import { openEditor, openSettings, sectionTitled } from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

function claudeSection(page: Page) {
  return sectionTitled(page, 'Claude');
}

// Where the saved key stands.
function savedKeyStatus(page: Page) {
  return claudeSection(page).getByRole('status');
}

function studyTimeSection(page: Page) {
  return sectionTitled(page, 'Study time');
}

function cardsSection(page: Page) {
  return sectionTitled(page, 'Cards');
}

function ankiSetupSection(page: Page) {
  return sectionTitled(page, 'Anki setup');
}

async function openEditorSettings(page: Page) {
  await openEditor(page);
  await openSettings(page);
  // Which shows once the add-on answers.
  await expect(studyTimeSection(page)).toBeVisible();
}

async function openReplaceForm(page: Page) {
  await claudeSection(page).getByRole('button', { name: 'Replace key' }).click();
}

async function pasteAndSave(page: Page) {
  await claudeSection(page)
    .getByLabel(/^(Claude|New) key$/)
    .fill('sk-ant-pasted');
  await claudeSection(page).getByRole('button', { name: 'Save key' }).click();
}

test('whole-page', async ({ page }) => {
  await openEditorSettings(page);
  await expect(claudeSection(page).getByText('Your key works')).toBeVisible();
  await expectScreenshots(page, 'whole-page');
});

test('card-types', async ({ page }) => {
  await openEditorSettings(page);
  await cardsSection(page).getByLabel('Listening').uncheck();
  await expect(cardsSection(page).getByText('Saved in Anki')).toBeVisible();
  await expectScreenshots(cardsSection(page), 'card-types');
});

test('study-time', async ({ page }) => {
  await openEditorSettings(page);
  await studyTimeSection(page).getByText('15 minutes').click();
  await expect(studyTimeSection(page).getByText('Saved in Anki')).toBeVisible();
  await expectScreenshots(studyTimeSection(page), 'study-time');
});

test('study-time-own-numbers', async ({ page }) => {
  // As the add-on answers for a deck it made before it had these choices.
  await page.route('**/api/anki/study-time', async (route) => {
    const response = await route.fetch();
    const inUse = { kind: 'ownNumbers', newCards: 20, reviews: 200 };
    await route.fulfill({ response, json: { ...(await response.json()), inUse } });
  });
  await openEditorSettings(page);
  await expect(studyTimeSection(page).getByText('As set in Anki')).toBeVisible();
  await expectScreenshots(studyTimeSection(page).getByRole('group'), 'study-time-own-numbers');
});

test('study-time-not-saved', async ({ page }) => {
  await page.route('**/api/anki/study-time', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 500, json: { details: 'DBError at study_time.py:140' } })
      : route.fallback(),
  );
  await openEditorSettings(page);
  await studyTimeSection(page).getByText('15 minutes').click();
  const error = studyTimeSection(page).getByRole('alert');
  await expect(error).toBeVisible();
  // With the buttons beside it.
  await expectScreenshots(error.locator('..'), 'study-time-not-saved');
});

test('anki-setup-problems', async ({ page }) => {
  const problems = {
    fsrsIsOff: true,
    decksOnDefault: ['Hebrew', 'Writing'],
    wordsApart: [{ noteType: 'Hebrew+', words: 120 }],
  };
  await page.route('**/api/anki/check-up', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({ json: problems })
      : route.fulfill({ json: { ...problems, decksOnDefault: [] } }),
  );
  await openEditorSettings(page);
  await expect(ankiSetupSection(page)).toBeVisible();
  await expectScreenshots(ankiSetupSection(page), 'anki-setup-problems');
  await ankiSetupSection(page)
    .getByRole('button', { name: "Use the card helper's options" })
    .click();
  await expect(ankiSetupSection(page).getByText("card helper's options are on")).toBeVisible();
  await expectScreenshots(ankiSetupSection(page), 'anki-setup-one-fixed');
});

test('checking-key', async ({ page }) => {
  // Never answered, so the check is still under way.
  await page.route('**/api/claude/key', () => {});
  await openEditorSettings(page);
  await expect(claudeSection(page).getByText('Checking your key')).toBeVisible();
  await expectScreenshots(savedKeyStatus(page), 'checking-key');
});

test('replacing-key', async ({ page }) => {
  await openEditorSettings(page);
  await expect(claudeSection(page).getByText('Your key works')).toBeVisible();
  await openReplaceForm(page);
  await expectScreenshots(claudeSection(page), 'replacing-key');
});

test('replaced-key', async ({ page }) => {
  await openEditorSettings(page);
  await openReplaceForm(page);
  await pasteAndSave(page);
  await expect(claudeSection(page).getByText('delete your old key')).toBeVisible();
  await expectScreenshots(claudeSection(page), 'replaced-key');
});

test('removed-key', async ({ page }) => {
  await openEditorSettings(page);
  await claudeSection(page).getByRole('button', { name: 'Remove key' }).click();
  await expect(claudeSection(page).getByText('Claude is off')).toBeVisible();
  await expectScreenshots(claudeSection(page), 'removed-key');
});

test.describe('with no key', () => {
  test.use({ anki: { scenario: 'no-claude-key' } });

  test('no-key', async ({ page }) => {
    await openEditorSettings(page);
    await expectScreenshots(claudeSection(page), 'no-key');
  });

  test('checking-pasted-key', async ({ page }) => {
    await page.route('**/api/claude/key', () => {});
    await openEditorSettings(page);
    await pasteAndSave(page);
    await expect(claudeSection(page).getByText('Checking the key you pasted')).toBeVisible();
    await expectScreenshots(claudeSection(page), 'checking-pasted-key');
  });
});

// Each says it twice: of the saved key, then of the one pasted.
for (const { situation, scenario, status, message, formIsOpen } of [
  {
    situation: 'Anthropic refusing any key',
    scenario: 'claude-key-refused',
    status: "doesn't work anymore",
    message: "didn't accept the key you pasted",
    formIsOpen: true,
  },
  {
    situation: 'Anthropic not answering',
    scenario: 'claude-key-unreachable',
    status: "didn't answer when Anki checked",
    message: "couldn't check the key you pasted",
    formIsOpen: false,
  },
]) {
  test.describe(`with ${situation}`, () => {
    test.use({ anki: { scenario } });

    test(scenario, async ({ page }) => {
      await openEditorSettings(page);
      await expect(claudeSection(page).getByText(status)).toBeVisible();
      if (!formIsOpen) await openReplaceForm(page);
      await pasteAndSave(page);
      await expect(claudeSection(page).getByText(message)).toBeVisible();
      await expectScreenshots(claudeSection(page), scenario);
    });
  });
}
