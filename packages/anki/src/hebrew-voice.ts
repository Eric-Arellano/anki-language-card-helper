// The voice in which a page reads a word aloud, as Anki does when a card has no recording.

// What a browser's `SpeechSynthesisVoice` says of itself.
type Voice = { readonly name: string; readonly lang: string; readonly localService: boolean };

// The one every `tts` tag in `note-type/` names. Safari hides it from pages, even
// once downloaded, so there the plain Carmit speaks.
const TEMPLATE_VOICE = 'Carmit (Enhanced)';

// Chrome on Android writes a language as Java does: `he_IL`, or `iw_IL` with Hebrew's old code.
const HEBREW = /^(he|iw)([-_]|$)/i;

/**
 * The voice of `voices` nearest to the one Anki picks: the one the card templates name, else the
 * first Hebrew one. Only one on the computer itself, since the browser sends what any other says to
 * a server. `undefined` when there is none.
 */
export function pickHebrewVoice<V extends Voice>(voices: readonly V[]): V | undefined {
  const hebrew = voices.filter(({ lang, localService }) => localService && HEBREW.test(lang));
  return hebrew.find(({ name }) => name === TEMPLATE_VOICE) ?? hebrew[0];
}
