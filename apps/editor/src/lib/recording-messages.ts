// What a recording's box says while it is empty: what Anki will play instead, or what to type first.
// Each card's template falls back to `{{tts}}` while `Audio` is empty: on `Word pointed`, or on a
// verb's `Answer pointed`, its infinitive and then its past.
import type { RecordedForm } from '@anki-hebrew/card/attachments.ts';
import type { Recordings } from '@anki-hebrew/card/draft.ts';

export type SpelledForm = { unpointed: string; pointed: string };

/** `readAloud` is what the box's “Listen” button says. Without it, the box has no such button. */
export type WithoutRecording = { message: string; readAloud?: string };

type RecordableWord = {
  word: SpelledForm;
  // While the note holds one.
  verbPast: SpelledForm | undefined;
  audio: Recordings;
  // Whether the learner has Listening cards on for new words.
  listeningOn: boolean;
};

/** What each form's box says while it is empty, if anything. */
export function withoutRecordings(
  recordable: RecordableWord,
): Record<RecordedForm, WithoutRecording | undefined> {
  return {
    word: withoutWordRecording(recordable),
    verbPast: withoutPastRecording(recordable),
  };
}

function withoutWordRecording({
  word,
  verbPast,
  audio,
  listeningOn,
}: RecordableWord): WithoutRecording | undefined {
  if (verbPast === undefined) {
    return isBlank(word.pointed)
      ? askForNiqqudOrRecording('word', word, listeningOn)
      : { message: 'Without a recording, Anki will read the word aloud.', readAloud: word.pointed };
  }
  if (audio.verbPast !== undefined) {
    return { message: 'Without a recording of the infinitive, Anki will play only the past.' };
  }
  if (isBlank(word.pointed)) return askForNiqqudOrRecording('infinitive', word, listeningOn);
  return isBlank(verbPast.pointed)
    ? {
        message: 'Without a recording, Anki will read the infinitive aloud.',
        readAloud: word.pointed,
      }
    : {
        message: 'Without recordings, Anki will read the infinitive and the past aloud.',
        readAloud: `${word.pointed} ${verbPast.pointed}`,
      };
}

// Quiet until there is a word to make cards of.
function askForNiqqudOrRecording(
  name: 'word' | 'infinitive',
  { unpointed }: SpelledForm,
  listeningOn: boolean,
): WithoutRecording | undefined {
  if (isBlank(unpointed)) return undefined;
  const gain = listeningOn ? 'get a Listening card too' : `hear the ${name} on your cards`;
  return { message: `To ${gain}, attach a recording or type the ${name} with niqqud.` };
}

function withoutPastRecording({
  word,
  verbPast,
  audio,
}: RecordableWord): WithoutRecording | undefined {
  if (verbPast === undefined) return undefined;
  if (audio.word !== undefined) {
    return { message: 'Without a recording of the past, Anki will play only the infinitive.' };
  }
  // Without niqqud, the infinitive's box says what to type first. With niqqud on both, it says that
  // Anki reads the past too.
  return !isBlank(word.pointed) && isBlank(verbPast.pointed)
    ? { message: 'Type the past with niqqud, and Anki will read the past aloud too.' }
    : undefined;
}

function isBlank(text: string): boolean {
  return text.trim() === '';
}
