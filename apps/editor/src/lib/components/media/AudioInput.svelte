<script lang="ts">
import type { Attachment, RecordedForm } from '@anki-hebrew/card/attachments.ts';
import { recordingCaution } from '@anki-hebrew/card/checks/recording.ts';
import { untrack } from 'svelte';
import { fetchReadings } from '#lib/api/dictionary.ts';
import { fetchForvoDownload, fetchForvoDownloads } from '#lib/api/forvo.ts';
import { describeError, type Problem } from '#lib/api/http.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import {
  audioAttachment,
  isAudio,
  playingForvoDownload,
  showingAttachment,
} from '#lib/media/attach.ts';
import type { ForvoDownload } from '#lib/media/forvo-filename.ts';
import { afterTypingPauses } from '#lib/typing-pause.ts';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import ExternalLink from '../ui/ExternalLink.svelte';

let {
  id,
  audio = $bindable(),
  form,
  label,
  spelling,
  pointed,
  spellingInput,
  whenBlank,
}: {
  // The word's recording, which the save bar can name, from `inputId`.
  id?: string;
  audio: Attachment | undefined;
  form: RecordedForm;
  label: string;
  // The form's spelling, which Downloads and Forvo are searched for.
  spelling: string;
  // The same form with niqqud, which says which of the spelling's readings a recording should say.
  pointed: string;
  // How the Forvo link's tooltip names the input `spelling` comes from.
  spellingInput: string;
  // What a blank box means for the note.
  whenBlank: string;
} = $props();

let refusal: string | undefined = $state.raw();
// What Downloads holds for the spelling, while the box is empty: several downloads to choose
// from, or why the folder couldn't be read.
let pickup:
  | { kind: 'choices'; downloads: ForvoDownload[] }
  | { kind: 'unreadable'; message: string }
  | { kind: 'failed'; problem: Problem }
  | undefined = $state.raw();
// Each way the spelling is read aloud, while the box is empty: a download may say any of them.
let readings: { spelling: string; pointed: string[] } | undefined = $state.raw();
// The spelling the attached audio was found in Downloads for. It is that spelling's recording, so
// another spelling drops it.
let foundFor: string | undefined;
// The spelling whose found recording the human removed. Its downloads become choices rather than
// attaching themselves again.
let declinedFor: string | undefined;

const wanted = $derived(spelling.trim());
const caution = $derived(
  readings?.spelling === wanted ? recordingCaution(readings.pointed, pointed) : undefined,
);
const orList = new Intl.ListFormat('en', { type: 'disjunction' });

// The human downloads from Forvo in another tab, so this looks when the spelling changes and
// whenever the tab regains focus. One download attaches itself, and several are choices, per Never
// guess. So is one download for a spelling with several readings.
async function lookInDownloads() {
  const lookingFor = wanted;
  if (audio !== undefined || lookingFor === '') {
    pickup = undefined;
    return;
  }
  try {
    const found = await afterTypingPauses(
      lookingFor,
      () => wanted,
      () => Promise.all([fetchForvoDownloads(lookingFor), readingsOf(lookingFor)]),
    );
    if (found === undefined || !stillLacks(lookingFor)) return;
    const [listing, pointedReadings] = found;
    readings = { spelling: lookingFor, pointed: pointedReadings };
    if (listing.kind === 'unreadable') {
      pickup = listing;
      return;
    }
    const [only, ...others] = listing.downloads;
    if (only === undefined) {
      pickup = undefined;
    } else if (others.length === 0 && pointedReadings.length < 2 && declinedFor !== lookingFor) {
      await attachDownload(only, lookingFor);
    } else {
      pickup = { kind: 'choices', downloads: listing.downloads };
    }
  } catch (error) {
    if (stillLacks(lookingFor)) pickup = { kind: 'failed', problem: describeError(error) };
  }
}

// Asked of each answer, since a slow one can come after the learner typed another spelling or
// attached a recording of their own.
function stillLacks(lookedFor: string): boolean {
  return audio === undefined && lookedFor === wanted;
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
  const current = wanted;
  untrack(() => {
    if (foundFor !== undefined && foundFor !== current) {
      audio = undefined;
      foundFor = undefined;
    }
    lookInDownloads();
  });
});

function remove() {
  if (foundFor !== undefined) declinedFor = foundFor;
  audio = undefined;
  foundFor = undefined;
  lookInDownloads();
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
    pickup = undefined;
  }
  return true;
}

function onchange(event: Event & { currentTarget: HTMLInputElement }) {
  attach([...(event.currentTarget.files ?? [])]);
  // Otherwise picking the same file again, after removing it, fires no change.
  event.currentTarget.value = '';
}
</script>

<svelte:window onfocus={lookInDownloads} />

{#snippet hebrewChoices(words: string[])}
  {#each orList.formatToParts(words) as part, index (index)}
    {#if part.type === 'element'}
      <bdi lang="he">{part.value}</bdi>
    {:else}
      {part.value}
    {/if}
  {/each}
{/snippet}

<fieldset
  {id}
  aria-label={label}
  data-recorded-form={form}
  class="space-y-2 rounded-lg border border-dashed border-taupe-700 bg-taupe-950/40 p-3"
>
  <div class="flex flex-wrap items-center gap-2">
    <span>{label}</span>
    <label class="text-sm has-focus-visible:ring-2">
      Choose file
      <input class="sr-only" type="file" accept=".mp3,audio/mpeg" {onchange}>
    </label>
    <span class="hint">or paste or drop an MP3</span>
    <ExternalLink
      label={LINKS.forvo.label}
      url={buildLinkUrl(LINKS.forvo, spelling)}
      blankInput={spellingInput}
    />
  </div>

  {#if audio === undefined}
    <p class="hint">{whenBlank}</p>
    {#if caution !== undefined}
      <p class="hint">
        {#if caution.listenFor === undefined}
          Without niqqud, <bdi lang="he">{wanted}</bdi> could be
          {@render hebrewChoices(caution.others)}. Check which one a recording says before you
          attach it.
        {:else}
          Without niqqud, <bdi lang="he">{wanted}</bdi> could also be
          {@render hebrewChoices(caution.others)}. Check that a recording says
          <bdi lang="he">{caution.listenFor}</bdi> before you attach it.
        {/if}
      </p>
    {/if}
  {:else}
    <div class="flex flex-wrap items-center gap-2">
      <!-- biome-ignore lint/a11y/useMediaCaption: A pronunciation is one word, named beside it. -->
      <audio controls aria-label="Recording" {@attach showingAttachment(audio)}></audio>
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
    </div>
  {/if}

  {#if pickup?.kind === 'choices'}
    <ul aria-label="Found in Downloads" class="space-y-1">
      {#each pickup.downloads as download (download.filename)}
        <!-- By name, so looking again on focus, which lists the same files, doesn't cut off one
        that is playing. -->
        {@const filename = download.filename}
        <li class="flex flex-wrap items-center gap-2">
          <!-- biome-ignore lint/a11y/useMediaCaption: A pronunciation is one word, named beside it. -->
          <audio controls preload="none" {@attach playingForvoDownload(filename)}></audio>
          <span>{download.filename}</span>
          <button
            type="button"
            class="text-sm"
            aria-label={`Attach ${download.filename}`}
            onclick={() => attachDownload(download, wanted)}
          >
            Attach
          </button>
        </li>
      {/each}
    </ul>
  {:else if pickup?.kind === 'unreadable'}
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
</fieldset>
