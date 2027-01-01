import { describe, expect, test } from 'vitest';
import type { Checking } from '#lib/ai/note-check.svelte.ts';
import { type SaveBarButtonState, saveBarButtons } from './save-bar-buttons.ts';

type Input = Parameters<typeof saveBarButtons>[0];

const NEW_WORD: Input = {
  isNew: true,
  claudeReady: true,
  hasPartOfSpeech: true,
  changed: 'nothing',
  saving: { status: { kind: 'idle' }, canReview: true, reviewOutdated: false },
  check: { checking: undefined, outdated: false },
  blockedBecause: undefined,
};
const EDIT: Input = { ...NEW_WORD, isNew: false, changed: 'fields' };
const BLOCKED = {
  saving: { ...NEW_WORD.saving, canReview: false },
  blockedBecause: 'Still needed: English meaning',
};

const REVIEWING: Input['saving'] = {
  status: { kind: 'reviewing', withClaude: true },
  canReview: true,
  reviewOutdated: false,
};
const OUTDATED_REVIEW = {
  saving: { ...REVIEWING, reviewOutdated: true },
  check: { checking: { kind: 'checked', findings: [] }, outdated: true },
} satisfies Partial<Input>;

const PASSED: Checking = { kind: 'checked', findings: [] };
const FOUND: Checking = {
  kind: 'checked',
  findings: [{ field: 'examples', problem: 'דג is masculine, so גדולה should be גדול.' }],
};
const FAILED: Checking = { kind: 'failed', message: 'Claude declined to answer.' };

function afterCheckOnly(checking: Checking, outdated = false): Partial<Input> {
  return {
    saving: { ...NEW_WORD.saving, status: { kind: 'checked' } },
    check: { checking, outdated },
  };
}

// A button as `id: label → action`, and then what sets it apart.
function summary({ id, label, action, title, ...flags }: SaveBarButtonState): string {
  const on = Object.entries(flags).flatMap(([name, value]) => (value ? [name] : []));
  return [`${id}: ${label} → ${action}`, ...on, ...(title === undefined ? [] : [title])].join(', ');
}

describe('saveBarButtons', () => {
  test.each<[string, Input, string[]]>([
    [
      'a new word',
      NEW_WORD,
      [
        'review: Check and add → reviewWithCheck, primary, asksClaude, hasShortcut',
        'skipCheck: Add without check → review',
      ],
    ],
    [
      'a new word that is blocked',
      { ...NEW_WORD, ...BLOCKED },
      [
        'review: Check and add → reviewWithCheck, primary, asksClaude, hasShortcut, disabled, Still needed: English meaning',
        'skipCheck: Add without check → review, disabled, Still needed: English meaning',
      ],
    ],
    [
      'a new word without Claude',
      { ...NEW_WORD, claudeReady: false },
      ['review: Add → review, primary, hasShortcut'],
    ],
    [
      'an edit',
      EDIT,
      [
        'review: Check and save → reviewWithCheck, primary, asksClaude, hasShortcut',
        'skipCheck: Save without check → review',
        'checkOnly: Check only → checkOnly, asksClaude',
      ],
    ],
    [
      'an edit without Claude',
      { ...EDIT, claudeReady: false },
      ['review: Save → review, primary, hasShortcut'],
    ],
    [
      'an edit without a part of speech',
      { ...EDIT, hasPartOfSpeech: false },
      [
        'review: Check and save → reviewWithCheck, primary, asksClaude, hasShortcut',
        'skipCheck: Save without check → review',
      ],
    ],
    [
      'an edit of only the cards',
      { ...EDIT, changed: 'onlyCards' },
      [
        'review: Save → review, primary, hasShortcut',
        'checkOnly: Check only → checkOnly, asksClaude',
      ],
    ],
    [
      'an edit that Claude is checking',
      { ...EDIT, ...afterCheckOnly({ kind: 'checking' }) },
      [
        'review: Check and save → reviewWithCheck, primary, asksClaude, hasShortcut',
        'skipCheck: Save without check → review',
        'checkOnly: Check only → checkOnly, asksClaude',
      ],
    ],
    [
      'an edit that passed a check',
      { ...EDIT, ...afterCheckOnly(PASSED) },
      [
        'review: Save → reviewWithCheck, primary, hasShortcut',
        'checkOnly: ✓ Checked by Claude → checkOnly, done',
      ],
    ],
    [
      'an edit that Claude found problems in',
      { ...EDIT, ...afterCheckOnly(FOUND) },
      [
        'review: Save → reviewWithCheck, primary, hasShortcut',
        'checkOnly: Checked by Claude → checkOnly, done',
      ],
    ],
    [
      'an edit whose check failed',
      { ...EDIT, ...afterCheckOnly(FAILED) },
      [
        'review: Check and save → reviewWithCheck, primary, asksClaude, hasShortcut',
        'skipCheck: Save without check → review',
        'checkOnly: Check only → checkOnly, asksClaude',
      ],
    ],
    [
      'an edit made after a check',
      { ...EDIT, ...afterCheckOnly(PASSED, true) },
      [
        'review: Check and save → reviewWithCheck, primary, asksClaude, hasShortcut',
        'skipCheck: Save without check → review',
        'checkOnly: Check only → checkOnly, asksClaude',
      ],
    ],
    [
      'an edit being sent',
      {
        ...EDIT,
        saving: { status: { kind: 'sending' }, canReview: false, reviewOutdated: false },
      },
      [
        'review: Check and save → reviewWithCheck, primary, asksClaude, hasShortcut, disabled',
        'skipCheck: Save without check → review, disabled',
        'checkOnly: Check only → checkOnly, asksClaude, disabled',
      ],
    ],
    [
      // Nothing is primary, so “Next word” is.
      'a word just added',
      {
        ...EDIT,
        changed: 'nothing',
        saving: { status: { kind: 'added' }, canReview: false, reviewOutdated: false },
        blockedBecause: 'Nothing changed',
      },
      [
        'review: Check and save → reviewWithCheck, asksClaude, hasShortcut, disabled, Nothing changed',
        'skipCheck: Save without check → review, disabled, Nothing changed',
        'checkOnly: Check only → checkOnly, asksClaude',
      ],
    ],
    [
      'a change to a word just saved',
      { ...EDIT, saving: { ...EDIT.saving, status: { kind: 'saved' } } },
      [
        'review: Check and save → reviewWithCheck, primary, asksClaude, hasShortcut',
        'skipCheck: Save without check → review',
        'checkOnly: Check only → checkOnly, asksClaude',
      ],
    ],
    [
      'the review of a new word',
      { ...NEW_WORD, saving: REVIEWING, check: { checking: PASSED, outdated: false } },
      ['confirm: Add to deck → confirm, primary, hasShortcut', 'cancel: Cancel → cancel'],
    ],
    [
      'the review of an edit',
      { ...EDIT, saving: REVIEWING, check: { checking: FOUND, outdated: false } },
      ['confirm: Save changes → confirm, primary, hasShortcut', 'cancel: Cancel → cancel'],
    ],
    [
      'a review that Claude is checking',
      {
        ...NEW_WORD,
        saving: REVIEWING,
        check: { checking: { kind: 'checking' }, outdated: false },
      },
      [
        'confirm: Add to deck → confirm, primary, hasShortcut, disabled, Waiting for Claude to finish checking.',
        'cancel: Cancel → cancel',
      ],
    ],
    [
      'a review of a word that is now blocked',
      { ...NEW_WORD, saving: { ...REVIEWING, canReview: false } },
      ['confirm: Add to deck → confirm, primary, hasShortcut, disabled', 'cancel: Cancel → cancel'],
    ],
    [
      'an outdated review of a new word',
      { ...NEW_WORD, ...OUTDATED_REVIEW },
      [
        'recheck: Check and add → recheckThenConfirm, primary, asksClaude, hasShortcut',
        'confirm: Add without check → confirmWithoutCheck',
        'cancel: Cancel → cancel',
      ],
    ],
    [
      // Skipping the check also abandons the one of the earlier version, so it needn't wait.
      'an outdated review that Claude is still checking',
      {
        ...NEW_WORD,
        ...OUTDATED_REVIEW,
        check: { checking: { kind: 'checking' }, outdated: true },
      },
      [
        'recheck: Check and add → recheckThenConfirm, primary, asksClaude, hasShortcut',
        'confirm: Add without check → confirmWithoutCheck',
        'cancel: Cancel → cancel',
      ],
    ],
    [
      'an outdated review of an edit',
      { ...EDIT, ...OUTDATED_REVIEW },
      [
        'recheck: Check and save → recheckThenConfirm, primary, asksClaude, hasShortcut',
        'confirm: Save without check → confirmWithoutCheck',
        'checkOnly: Check only → recheck, asksClaude',
        'cancel: Cancel → cancel',
      ],
    ],
  ])('%s', (_, input, buttons) => {
    expect(saveBarButtons(input).map(summary)).toEqual(buttons);
  });
});
