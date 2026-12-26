// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  audioWidget,
  dropFiles,
  fillInputs,
  fillVerb,
  input,
  renderConnectedEditor,
  typeInto,
} from './testing/editor-page.ts';

const CARMIT = { name: 'Carmit', lang: 'he-IL', localService: true } as SpeechSynthesisVoice;
const DIDNT_PLAY = "Your computer's voice didn't play. Click “Listen” to try again.";

class FakeUtterance {
  readonly text: string;
  voice: SpeechSynthesisVoice | null = null;
  lang = '';
  onend: () => void = () => {};
  onerror: () => void = () => {};
  constructor(text: string) {
    this.text = text;
  }
}

/** A browser's speech, which plays nothing and says when an utterance ends only once told to. */
class FakeSynthesis extends EventTarget {
  voices: SpeechSynthesisVoice[] = [];
  readonly spoken: FakeUtterance[] = [];
  getVoices() {
    return this.voices;
  }
  speak(utterance: FakeUtterance) {
    this.spoken.push(utterance);
  }
}

let synthesis: FakeSynthesis;

beforeEach(() => {
  synthesis = new FakeSynthesis();
  synthesis.voices = [CARMIT];
  vi.stubGlobal('speechSynthesis', synthesis);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  URL.createObjectURL = vi.fn(() => 'blob:recording');
  URL.revokeObjectURL = vi.fn();
});

function listenButton() {
  return screen.queryByRole<HTMLButtonElement>('button', { name: 'Listen' });
}

async function pressListen() {
  await fireEvent.click(screen.getByRole('button', { name: 'Listen' }));
}

function isPulsing() {
  return listenButton()?.querySelector('.animate-pulse') !== null;
}

describe('CardEditor', () => {
  describe('listening to the computer voice', () => {
    test('waits for the word with niqqud, then says it as typed', async () => {
      await renderConnectedEditor();
      await typeInto(input('Hebrew word, without niqqud'), 'דג');
      expect(listenButton()?.disabled).toBe(true);
      expect(listenButton()?.title).toBe('Type the word with niqqud first');

      await typeInto(input('Hebrew word, with niqqud'), ' דָּג ');
      expect(listenButton()?.title).toBe('');
      await pressListen();
      expect(synthesis.spoken.map(({ text, voice, lang }) => ({ text, voice, lang }))).toEqual([
        { text: 'דָּג', voice: CARMIT, lang: 'he-IL' },
      ]);
    });

    test('says a word that takes no niqqud, as Anki will', async () => {
      await renderConnectedEditor();
      await typeInto(input('Hebrew word, with niqqud'), 'צה״ל');
      await pressListen();
      expect(synthesis.spoken.map(({ text }) => text)).toEqual(['צה״ל']);
    });

    test('shows that it is playing until the voice ends, and starts nothing else', async () => {
      await renderConnectedEditor();
      await typeInto(input('Hebrew word, with niqqud'), 'דָּג');
      await pressListen();
      await pressListen();
      expect(isPulsing()).toBe(true);
      expect(synthesis.spoken).toHaveLength(1);

      synthesis.spoken[0]?.onend();
      await vi.waitFor(() => expect(isPulsing()).toBe(false));
      await pressListen();
      expect(synthesis.spoken).toHaveLength(2);
    });

    test('says when the voice fails, until the next press', async () => {
      await renderConnectedEditor();
      await typeInto(input('Hebrew word, with niqqud'), 'דָּג');
      await pressListen();
      synthesis.spoken[0]?.onerror();
      expect((await screen.findByText(DIDNT_PLAY)).getAttribute('role')).toBe('alert');
      await pressListen();
      expect(screen.queryByText(DIDNT_PLAY)).toBeNull();
    });
  });

  describe('when the browser lists its voices late', () => {
    test('offers to listen once a Hebrew one is there', async () => {
      synthesis.voices = [];
      await renderConnectedEditor();
      expect(listenButton()).toBeNull();
      synthesis.voices = [CARMIT];
      synthesis.dispatchEvent(new Event('voiceschanged'));
      expect(await screen.findByRole('button', { name: 'Listen' })).toBeTruthy();
    });
  });

  describe('with a recording attached', () => {
    test('offers only the recording, which Anki plays instead', async () => {
      await renderConnectedEditor();
      await dropFiles([new File(['mp3'], 'dag.mp3', { type: 'audio/mpeg' })]);
      expect(listenButton()).toBeNull();
      await fireEvent.click(screen.getByRole('button', { name: 'Remove audio' }));
      expect(listenButton()).not.toBeNull();
    });
  });

  describe('for a verb with an infinitive', () => {
    test('says the infinitive and then the past, once both have niqqud', async () => {
      await renderConnectedEditor();
      await fillInputs({ word: 'ללכת', pointed: '', gloss: 'to go' });
      await fillVerb("pa'al", '', 'הלך');
      await typeInto(input('Past for “he”, with niqqud'), 'הָלַךְ');
      expect(listenButton()?.disabled).toBe(true);

      await typeInto(input('Infinitive, with niqqud'), 'לָלֶכֶת');
      await pressListen();
      expect(synthesis.spoken.map(({ text }) => text)).toEqual(['לָלֶכֶת הָלַךְ']);
      expect(audioWidget('Past audio').queryByRole('button', { name: 'Listen' })).toBeNull();
    });
  });
});
