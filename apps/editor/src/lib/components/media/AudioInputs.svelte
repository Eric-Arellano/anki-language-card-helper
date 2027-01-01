<script lang="ts">
import type { Attachment, RecordedForm } from '@anki-hebrew/card/attachments.ts';
import type { Recordings } from '@anki-hebrew/card/draft.ts';
import { recordedFormNamedBy } from '@anki-hebrew/card/forvo-filename.ts';
import { INPUT_NAMES } from '@anki-hebrew/card/input-names.ts';
import { attachmentsChange } from '@anki-hebrew/card/note/changed-from.ts';
import { isAudio, pastedFiles } from '#lib/media/attach.ts';
import { boxForStrayRecording, draggedKinds, recordedFormAt } from '#lib/media/drop-target.ts';
import { type SpelledForm, withoutRecordings } from '#lib/recording-messages.ts';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import Row from '../ui/Row.svelte';
import AudioInput from './AudioInput.svelte';

let {
  audio = $bindable(),
  held,
  listeningOn,
  word,
  verbPast,
}: {
  audio: Recordings;
  // What Anki holds, while there is a note to differ from.
  held: Recordings | undefined;
  // Whether the learner has Listening cards on for new words.
  listeningOn: boolean;
  word: SpelledForm;
  // While the note holds one.
  verbPast: SpelledForm | undefined;
} = $props();

// The name of the input each form's spelling comes from.
const SPELLING_INPUTS: Record<RecordedForm, string> = {
  word: INPUT_NAMES.word,
  verbPast: INPUT_NAMES.pastUnpointed,
};

const shownForms: RecordedForm[] = $derived(
  verbPast === undefined ? ['word'] : ['word', 'verbPast'],
);
const spellings = $derived(
  shownForms.map((form) => ({ form, spelling: spellingOf(form).unpointed })),
);
// A verb's two boxes each say which form they hold, as the editor's inputs do.
const labels: Record<RecordedForm, string> = $derived({
  word: verbPast === undefined ? 'Audio' : 'Infinitive audio',
  verbPast: 'Past audio',
});
const withoutRecording = $derived(withoutRecordings({ word, verbPast, audio, listeningOn }));
const boxes: Partial<Record<RecordedForm, AudioInput>> = $state({});
let refusal: string | undefined = $state.raw();
let dropLandsOn: RecordedForm | undefined = $state();
const strayBox = $derived(
  boxForStrayRecording(shownForms.map((form) => ({ form, filled: audio[form] !== undefined }))),
);

function spellingOf(form: RecordedForm): SpelledForm {
  return form === 'word' ? word : (verbPast ?? { unpointed: '', pointed: '' });
}

function listed(recording: Attachment | undefined): Attachment[] {
  return recording === undefined ? [] : [recording];
}

// Takes nothing unless `files` holds audio.
function attach(target: EventTarget | null, files: readonly File[]): boolean {
  const recordings = files.filter(isAudio);
  if (recordings.length === 0) return false;
  const boxed = recordedFormAt(target);
  if (boxed !== undefined) {
    place(boxed, recordings);
    return true;
  }
  // A download for the past and one for the infinitive can arrive together, each for its own box.
  const named = recordings.map((file) => recordedFormNamedBy(file.name, spellings));
  const namedForms = named.filter((form) => form !== undefined);
  if (namedForms.length === recordings.length) {
    for (const form of new Set(namedForms)) {
      place(
        form,
        recordings.filter((_, index) => named[index] === form),
      );
    }
    return true;
  }
  if (strayBox === undefined) {
    // Only two boxes leave it a guess: both empty, or both full.
    refusal =
      audio.word === undefined
        ? `Drop the recording on “${labels.word}” or “${labels.verbPast}”, for the form it says.`
        : 'Both recordings are attached. Drop the new recording on the one it replaces.';
    return true;
  }
  place(strayBox, recordings);
  return true;
}

function place(form: RecordedForm, recordings: readonly File[]) {
  refusal = undefined;
  boxes[form]?.attach(recordings);
}

function onpaste(event: ClipboardEvent) {
  if (attach(event.target, pastedFiles(event.clipboardData))) event.preventDefault();
}

// Lights no box where the recording's name, which only the drop gives, will choose between two.
function ondragover(event: DragEvent) {
  dropLandsOn = draggedKinds(event).audio ? (recordedFormAt(event.target) ?? strayBox) : undefined;
}

function ondragleave(event: DragEvent) {
  if (event.relatedTarget === null) dropLandsOn = undefined;
}

function ondrop(event: DragEvent) {
  dropLandsOn = undefined;
  if (attach(event.target, [...(event.dataTransfer?.files ?? [])])) event.preventDefault();
}
</script>

<svelte:window {onpaste} {ondragover} {ondragleave} {ondrop} />

{#each shownForms as form (form)}
  {@const label = labels[form]}
  {@const { unpointed, pointed } = spellingOf(form)}
  <!-- The name counts as the box too, since a refusal says to drop on it. It takes focus on a click,
       which aims a paste. -->
  <Row name={label} data-recorded-form={form} tabindex={-1}>
    <ChangedFrom
      {label}
      change={attachmentsChange(held && listed(held[form]), listed(audio[form]), 'recording')}
      quoted={false}
      onrestore={() => (audio[form] = held?.[form])}
    >
      <AudioInput
        bind:this={boxes[form]}
        bind:audio={audio[form]}
        {form}
        {label}
        spelling={unpointed}
        {pointed}
        spellingInput={SPELLING_INPUTS[form]}
        withoutRecording={withoutRecording[form]}
        dropLandsHere={dropLandsOn === form}
      />
    </ChangedFrom>
  </Row>
{/each}

{#if refusal !== undefined}
  <p role="alert" class="pb-3.5 text-red-400">{refusal}</p>
{/if}
