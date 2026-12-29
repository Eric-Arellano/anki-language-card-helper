<script lang="ts">
import type { Attachment, RecordedForm } from '@anki-hebrew/card/attachments.ts';
import { recordingCaution } from '@anki-hebrew/card/checks/recording.ts';
import type { ForvoDownload } from '@anki-hebrew/card/forvo-filename.ts';
import { tick, untrack } from 'svelte';
import { fetchReadings } from '#lib/api/dictionary.ts';
import { fetchForvoDownload, fetchForvoDownloads } from '#lib/api/forvo.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import {
  audioAttachment,
  isAudio,
  playingForvoDownload,
  showingAttachment,
} from '#lib/media/attach.ts';
import { describeError, type Problem } from '#lib/problem.ts';
import { RECORDINGS_PAGE_URL } from '#lib/site.ts';
import { afterTypingPauses } from '#lib/typing-pause.ts';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import ExternalLink from '../ui/ExternalLink.svelte';
import FileSlot from './FileSlot.svelte';
import ListenButton from './ListenButton.svelte';
import RecordingCaution from './RecordingCaution.svelte';

let {
  audio = $bindable(),
  form,
  label,
  spelling,
  pointed,
  spellingInput,
  withoutRecording,
  dropLandsHere,
}: {
  audio: Attachment | undefined;
  form: RecordedForm;
  label: string;
  // The form's spelling, which Downloads and Forvo are searched for.
  spelling: string;
  // The same form with niqqud, which says which of the spelling's readings a recording should say.
  pointed: string;
  // How the Forvo link's tooltip names the input `spelling` comes from.
  spellingInput: string;
  // What the box says Anki does while it is empty, if anything, and what its “Listen” button says,
  // if it has one.
  withoutRecording: { message: string; readAloud?: string } | undefined;
  // Whether a recording being dragged would land here.
  dropLandsHere: boolean;
} = $props();

const uid = $props.id();

type Readings = { spelling: string; pointed: string[] };

let refusal: string | undefined = $state.raw();
// What Downloads holds for the spelling, while the box is empty: several downloads to choose
// from, or why the folder couldn't be read.
let pickup:
  | { kind: 'choices'; downloads: ForvoDownload[] }
  | { kind: 'unreadable'; message: string }
  | { kind: 'failed'; problem: Problem }
  | undefined = $state.raw();
// Each way the spelling is read aloud: a recording may say any of them.
let readings: Readings | undefined = $state.raw();
// The spelling the attached audio was found in Downloads for. It is that spelling's recording, so
// another spelling drops it.
let foundFor: string | undefined;
// The spelling whose found recording the human removed. Its downloads become choices rather than
// attaching themselves again.
let declinedFor: string | undefined;
// The niqqud when the human picked the attached recording from the choices, which already said what
// to listen for. Other niqqud since then is worth another check.
let pickedFor: string | undefined = $state.raw();
let box: HTMLFieldSetElement;

const currentSpelling = $derived(spelling.trim());
const caution = $derived(
  readings?.spelling === currentSpelling ? recordingCaution(readings.pointed, pointed) : undefined,
);

// Finds the spelling's readings and, while the box is empty, its recordings in Downloads. The human
// downloads from Forvo in another tab, so this runs when the spelling changes and whenever the tab
// regains focus.
async function lookUpSpelling() {
  const lookingFor = currentSpelling;
  // A stored recording was checked when it was attached.
  if (audio?.kind === 'stored' || lookingFor === '') {
    pickup = undefined;
    return;
  }
  try {
    const found = await afterTypingPauses(
      lookingFor,
      () => currentSpelling,
      () =>
        Promise.all([
          audio === undefined ? fetchForvoDownloads(lookingFor) : undefined,
          readingsOf(lookingFor),
        ]),
    );
    if (found === undefined || lookingFor !== currentSpelling) return;
    const [listing, pointedReadings] = found;
    readings = { spelling: lookingFor, pointed: pointedReadings };
    if (listing === undefined || audio !== undefined) return;
    if (listing.kind === 'unreadable') {
      pickup = listing;
      return;
    }
    await attachOrOffer(listing.downloads, readings);
  } catch (error) {
    if (stillLacks(lookingFor)) pickup = { kind: 'failed', problem: describeError(error) };
  }
}

// One download attaches itself, and several are choices, per Never guess. So is one download for a
// spelling with several readings.
async function attachOrOffer(
  downloads: ForvoDownload[],
  { spelling: lookedFor, pointed: pointedReadings }: Readings,
) {
  const [only, ...others] = downloads;
  if (only === undefined) {
    pickup = undefined;
  } else if (others.length === 0 && pointedReadings.length < 2 && declinedFor !== lookedFor) {
    await attachDownload(only, lookedFor);
  } else {
    pickup = { kind: 'choices', downloads };
  }
}

// Asked of each answer, since a slow one can come after the learner typed another spelling or
// attached a recording of their own.
function stillLacks(lookedFor: string): boolean {
  return audio === undefined && lookedFor === currentSpelling;
}

// Looking again on each focus only needs the folder, since a spelling's readings don't change.
async function readingsOf(lookingFor: string): Promise<string[]> {
  return readings?.spelling === lookingFor ? readings.pointed : fetchReadings(lookingFor);
}

async function attachDownload(download: ForvoDownload, forSpelling: string) {
  try {
    const file = await fetchForvoDownload(download);
    if (!stillLacks(forSpelling)) return;
    const attachment = audioAttachment(file);
    audio = attachment && { ...attachment, foundInDownloads: true };
    foundFor = forSpelling;
    pickup = undefined;
    refusal = undefined;
  } catch (error) {
    if (stillLacks(forSpelling)) pickup = { kind: 'failed', problem: describeError(error) };
  }
}

$effect(() => {
  const current = currentSpelling;
  untrack(() => {
    if (foundFor !== undefined && foundFor !== current) {
      audio = undefined;
      foundFor = undefined;
    }
    lookUpSpelling();
  });
});

async function pick(download: ForvoDownload) {
  pickedFor = pointed;
  await attachDownload(download, currentSpelling);
  await keepFocus();
}

// The control just used may be gone, which would send a keyboard back to the top of the page.
async function keepFocus() {
  await tick();
  if (document.activeElement === document.body) box.focus();
}

async function remove() {
  if (foundFor !== undefined) declinedFor = foundFor;
  audio = undefined;
  foundFor = undefined;
  lookUpSpelling();
  await keepFocus();
}

/** Takes nothing unless `files` holds audio, and then at most one MP3. */
export function attach(files: readonly File[]): boolean {
  const [recording, ...others] = files.filter(isAudio);
  if (recording === undefined) return false;
  const attachment = audioAttachment(recording);
  if (others.length > 0) {
    refusal = 'Attach one recording at a time.';
  } else if (attachment === undefined) {
    refusal = `The card helper only takes MP3 recordings, and ${recording.name} isn't an MP3.`;
  } else {
    refusal = undefined;
    audio = attachment;
    foundFor = undefined;
    pickedFor = undefined;
    pickup = undefined;
  }
  return true;
}

async function onchange(event: Event & { currentTarget: HTMLInputElement }) {
  attach([...(event.currentTarget.files ?? [])]);
  // Otherwise picking the same file again, after removing it, fires no change.
  event.currentTarget.value = '';
  await keepFocus();
}
</script>

<svelte:window onfocus={lookUpSpelling} />

<fieldset
  bind:this={box}
  tabindex="-1"
  aria-label={label}
  class={['min-w-0 space-y-2 rounded-lg', audio !== undefined && dropLandsHere && 'bg-sky-950/40']}
>
  <div class="flex flex-wrap items-center gap-2">
    {#if audio !== undefined}
      <!-- biome-ignore lint/a11y/useMediaCaption: A pronunciation is one word, named beside it. -->
      <audio
        controls
        class="h-9 max-w-full"
        aria-label="Recording"
        {@attach showingAttachment(audio)}
      ></audio>
      <span>{audio.filename}</span>
      <!-- Said, since a download the human forgot about would otherwise attach unexplained. -->
      {#if audio.kind === 'new' && audio.foundInDownloads}
        <span class="hint">from Downloads</span>
      {/if}
      <button
        type="button"
        class="h-6 w-6 p-0 leading-none"
        aria-label={`Remove ${label.toLowerCase()}`}
        onclick={remove}
      >
        ×
      </button>
      {#if caution !== undefined && audio.kind === 'new' && pickedFor !== pointed}
        <div class="w-full"><RecordingCaution {caution} attached /></div>
      {/if}
    {:else}
      {#if pickup?.kind === 'choices'}
        <span id="{uid}-found" class="hint">Found in Downloads</span>
        <div class="w-full space-y-2">
          {#if caution !== undefined}
            <RecordingCaution {caution} attached={false} />
          {/if}
          <ul aria-labelledby="{uid}-found" class="space-y-1">
            {#each pickup.downloads as download (download.filename)}
              <!-- By name, so looking again on focus, which lists the same files, doesn't cut off
              one that is playing. -->
              {@const filename = download.filename}
              <li class="flex flex-wrap items-center gap-2">
                <!-- biome-ignore lint/a11y/useMediaCaption: A pronunciation is one word, named beside it. -->
                <audio
                  controls
                  class="h-9 max-w-full"
                  preload="none"
                  {@attach playingForvoDownload(filename)}
                ></audio>
                <span>{download.filename}</span>
                <button
                  type="button"
                  class="text-sm"
                  aria-label={`Attach ${download.filename}`}
                  onclick={() => pick(download)}
                >
                  Attach
                </button>
              </li>
            {/each}
          </ul>
        </div>
      {/if}
      <!-- Only while the box is empty, since a download attaches itself only then. To replace a
      recording, the learner removes it first. -->
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
        <FileSlot pickerLabel="Choose file" accept=".mp3,audio/mpeg" {onchange} {dropLandsHere}>
          <span>Paste or drop {pickup?.kind === 'choices' ? 'another' : 'any'} MP3</span>
        </FileSlot>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="hint">or get one from</span>
          <ExternalLink
            label={LINKS.forvo.label}
            url={buildLinkUrl(LINKS.forvo, spelling)}
            blankInput={spellingInput}
          />
          <!-- Once for a verb's two boxes. Whoever has downloads to choose from knows how already. -->
          {#if form === 'word' && pickup?.kind !== 'choices'}
            <a class="link text-sm" href={RECORDINGS_PAGE_URL} target="_blank" rel="noreferrer"
              >How to get a recording</a
            >
          {/if}
        </div>
      </div>
    {/if}
  </div>

  {#if pickup?.kind === 'unreadable'}
    <p class="hint">{pickup.message}</p>
  {:else if pickup?.kind === 'failed'}
    <ErrorMessage
      lead="The card helper couldn't get a recording from your Downloads folder."
      problem={pickup.problem}
    />
  {/if}

  {#if refusal !== undefined}
    <p role="alert" class="text-red-400">{refusal}</p>
  {/if}

  <!-- Not beside recordings to choose from, since choosing one comes first. -->
  {#if audio === undefined && pickup?.kind !== 'choices' && withoutRecording !== undefined}
    <div class="flex flex-wrap items-center gap-2">
      <p class="hint">{withoutRecording.message}</p>
      {#if withoutRecording.readAloud !== undefined}
        <ListenButton pointed={withoutRecording.readAloud} />
      {/if}
    </div>
  {/if}
</fieldset>
