<script lang="ts">
import { hasHebrewLetters } from '@anki-hebrew/hebrew/letters.ts';
import { on } from 'svelte/events';
import { createSubscriber } from 'svelte/reactivity';
import { pickHebrewVoice } from '#lib/hebrew-voice.ts';

let {
  pointed,
}: {
  // What Anki will read aloud: `Word pointed`.
  pointed: string;
} = $props();

// A webview built without speech has none.
const synthesis: SpeechSynthesis | undefined = globalThis.speechSynthesis;

// A browser lists no voices until some time after the page first asks.
const followVoices = createSubscriber((update) =>
  synthesis === undefined ? undefined : on(synthesis, 'voiceschanged', update),
);
const voice = $derived.by(() => {
  followVoices();
  return pickHebrewVoice(synthesis?.getVoices() ?? []);
});
let playback: 'idle' | 'speaking' | 'failed' = $state('idle');

function listen() {
  // A press while the voice speaks does nothing. Chrome often loses a word spoken right after
  // `cancel`, and then stays silent, so nothing here starts over.
  if (synthesis === undefined || voice === undefined || playback === 'speaking') return;
  const utterance = new SpeechSynthesisUtterance(pointed.trim());
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.onend = () => {
    playback = 'idle';
  };
  utterance.onerror = () => {
    playback = 'failed';
  };
  playback = 'speaking';
  synthesis.speak(utterance);
}
</script>

{#if voice !== undefined}
  {@const hasWord = hasHebrewLetters(pointed)}
  <button
    type="button"
    class="inline-flex items-center gap-1.5 text-sm"
    disabled={!hasWord}
    title={hasWord ? undefined : 'Type the word with niqqud first'}
    onclick={listen}
  >
    <!-- It pulses from the press, since a voice can take a second to load before it speaks. -->
    <svg
      class={['size-4 shrink-0', playback === 'speaking' && 'animate-pulse text-sky-400']}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M2 6v4h2.5L8 13V3L4.5 6zM10.5 6a3 3 0 0 1 0 4M12.5 4a6 6 0 0 1 0 8" />
    </svg>
    Listen
  </button>
  {#if playback === 'failed'}
    <p role="alert" class="text-sm text-red-400">
      Your computer's voice didn't play. Click “Listen” to try again.
    </p>
  {/if}
{/if}
