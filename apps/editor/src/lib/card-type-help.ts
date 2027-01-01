import type { SettingsCardType } from '@anki-hebrew/anki/card-types.ts';

/** What each card asks of the learner, beside the checkbox that turns it on or off. */
export const CARD_TYPE_HELP: Record<SettingsCardType, string> = {
  Writing: 'You see the English and type the Hebrew, which also helps you speak.',
  Listening: 'You hear the Hebrew and recall the English.',
};
