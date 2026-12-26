// The play buttons on the site's cards, which say the word in the visitor's own Hebrew voice, as
// Anki would. `AnkiCard.astro` hides them until there is such a voice.
import { pickHebrewVoice } from '@anki-hebrew/anki/hebrew-voice.ts';

/** Lets each card in `hosts`, the elements whose shadow roots hold them, speak when pressed. */
export function letCardsSpeak(hosts: readonly HTMLElement[], synthesis: SpeechSynthesis): void {
  // A browser lists no voices until some time after the page first asks.
  function showButtons() {
    const canSpeak = pickHebrewVoice(synthesis.getVoices()) !== undefined;
    for (const host of hosts) host.toggleAttribute('data-can-speak', canSpeak);
  }
  synthesis.addEventListener('voiceschanged', showButtons);
  showButtons();

  let isSpeaking = false;
  function speak(button: HTMLElement) {
    const voice = pickHebrewVoice(synthesis.getVoices());
    // As in the card helper's `ListenButton.svelte`, a press while the voice speaks does nothing,
    // since Chrome often loses a word spoken right after `cancel`.
    if (voice === undefined || isSpeaking) return;
    const utterance = new SpeechSynthesisUtterance(button.dataset.says);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    function stop() {
      isSpeaking = false;
      button.classList.remove('speaking');
    }
    utterance.onend = stop;
    utterance.onerror = stop;
    isSpeaking = true;
    button.classList.add('speaking');
    synthesis.speak(utterance);
  }

  for (const host of hosts) {
    for (const button of host.shadowRoot?.querySelectorAll<HTMLElement>('[data-says]') ?? []) {
      button.addEventListener('click', () => speak(button));
    }
  }
}
