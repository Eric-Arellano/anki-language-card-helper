import type { createNoteCheck } from '#lib/ai/note-check.svelte.ts';
import type { createSaving } from './saving.svelte.ts';

export type SaveBarAction =
  | 'review'
  | 'reviewWithCheck'
  | 'checkOnly'
  | 'recheck'
  | 'recheckThenConfirm'
  | 'confirm'
  | 'confirmWithoutCheck'
  | 'cancel';

export type SaveBarButtonState = {
  // Stays the same while the label and action change, so that the button stays mounted and keeps its
  // focus: `review` when Claude answers or turns off, and `confirm` while a review is outdated.
  id: 'review' | 'skipCheck' | 'checkOnly' | 'recheck' | 'confirm' | 'cancel';
  label: string;
  action: SaveBarAction;
  primary?: boolean;
  asksClaude?: boolean;
  // One button always has it, though it may be disabled.
  hasShortcut?: boolean;
  disabled?: boolean;
  done?: boolean;
  title?: string;
};

const NEW_WORD_LABELS = {
  check: 'Check and add',
  skipCheck: 'Add without check',
  // With no check offered beside it, which is when the button needn't say that it skips one.
  save: 'Add',
  confirm: 'Add to deck',
};
const HELD_WORD_LABELS = {
  check: 'Check and save',
  skipCheck: 'Save without check',
  save: 'Save',
  confirm: 'Save changes',
};

/** The save bar's own buttons, in order. When none is primary, “Next word” is. */
export function saveBarButtons({
  isNew,
  claudeReady,
  hasPartOfSpeech,
  changed,
  saving,
  check,
  blockedBecause,
}: {
  isNew: boolean;
  claudeReady: boolean;
  // Claude can't check a word without one.
  hasPartOfSpeech: boolean;
  // What a save would change of a word that Anki holds. Always `nothing` for a new word.
  changed: 'nothing' | 'fields' | 'onlyCards';
  saving: Pick<ReturnType<typeof createSaving>, 'status' | 'canReview' | 'reviewOutdated'>;
  check: Pick<ReturnType<typeof createNoteCheck>, 'checking' | 'outdated'>;
  blockedBecause: string | undefined;
}): SaveBarButtonState[] {
  const labels = isNew ? NEW_WORD_LABELS : HELD_WORD_LABELS;
  const { status, canReview, reviewOutdated } = saving;
  const { checking } = check;

  // Claude has nothing to check when only the cards changed, and a check costs money.
  const checksWithClaude = claudeReady && changed !== 'onlyCards';
  // While Claude's answer shows and still holds, checking again would only show it again. The review
  // reuses that answer, so a save then costs nothing.
  const isChecked = status.kind === 'checked' && checking?.kind === 'checked' && !check.outdated;
  const offersCheck = checksWithClaude && !isChecked;
  const skipCheckLabel = offersCheck ? labels.skipCheck : labels.save;
  // Only for an edit, where it checks a note with nothing to save. A new word's check stops at the
  // review anyway, where a fix can be checked again.
  const checksOnly = claudeReady && hasPartOfSpeech && !isNew;

  if (status.kind === 'reviewing') {
    const cancel: SaveBarButtonState = { id: 'cancel', label: 'Cancel', action: 'cancel' };
    if (!reviewOutdated) {
      const isWaiting = checking?.kind === 'checking';
      return [
        {
          id: 'confirm',
          label: labels.confirm,
          action: 'confirm',
          primary: true,
          hasShortcut: true,
          disabled: !canReview || isWaiting,
          title: isWaiting ? 'Waiting for Claude to finish checking.' : undefined,
        },
        cancel,
      ];
    }
    // An edit made after Claude's answer offers the choices from before the review again, with
    // checking leading, since the edit is usually a fix worth checking. Saving stays one click away
    // for when the fix was Claude's own rewrite.
    return [
      {
        id: 'recheck',
        label: labels.check,
        action: 'recheckThenConfirm',
        primary: true,
        asksClaude: true,
        hasShortcut: true,
      },
      {
        id: 'confirm',
        label: skipCheckLabel,
        action: 'confirmWithoutCheck',
        disabled: !canReview,
      },
      ...(checksOnly
        ? [{ id: 'checkOnly', label: 'Check only', action: 'recheck', asksClaude: true } as const]
        : []),
      cancel,
    ];
  }

  // Until the learner changes the note they just added or saved, moving on is what's left to do.
  const nextWordLeads =
    (status.kind === 'added' || status.kind === 'saved') && changed === 'nothing';
  // The tick only when Claude found nothing, since above a list of problems it would say that the word
  // passed.
  const checkedLabel =
    checking?.kind === 'checked' && checking.findings.length === 0
      ? '✓ Checked by Claude'
      : 'Checked by Claude';
  return [
    {
      id: 'review',
      label: offersCheck ? labels.check : labels.save,
      action: checksWithClaude ? 'reviewWithCheck' : 'review',
      primary: !nextWordLeads,
      asksClaude: offersCheck,
      hasShortcut: true,
      disabled: !canReview,
      title: blockedBecause,
    },
    ...(offersCheck
      ? [
          {
            id: 'skipCheck',
            label: labels.skipCheck,
            action: 'review',
            disabled: !canReview,
            title: blockedBecause,
          } as const,
        ]
      : []),
    ...(checksOnly
      ? [
          {
            id: 'checkOnly',
            label: isChecked ? checkedLabel : 'Check only',
            action: 'checkOnly',
            asksClaude: !isChecked,
            done: isChecked,
            disabled: status.kind === 'sending',
          } as const,
        ]
      : []),
  ];
}
