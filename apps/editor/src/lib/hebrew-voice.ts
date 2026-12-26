// The computer voice that reads a word aloud, as Anki will when a card has no recording.

type Voice = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>;

// The one every `tts` tag in `packages/anki/src/note-type/` names. Safari hides it from pages, even
// once downloaded, so there the plain Carmit speaks.
const TEMPLATE_VOICE = 'Carmit (Enhanced)';

/**
 * The voice of `voices` nearest to the one Anki picks: the one the card templates name, else the
 * first Hebrew one. Only one on the computer itself, since the browser sends what any other says to
 * a server. `undefined` when there is none.
 */
export function pickHebrewVoice<V extends Voice>(voices: readonly V[]): V | undefined {
  const hebrew = voices.filter(({ lang, localService }) => localService && /^he(-|$)/i.test(lang));
  return hebrew.find(({ name }) => name === TEMPLATE_VOICE) ?? hebrew[0];
}
