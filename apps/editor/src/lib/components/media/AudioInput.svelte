<script lang="ts">
import type { Attachment, RecordedForm } from '@anki-hebrew/card/attachments.ts';
import type { ForvoDownload } from '@anki-hebrew/card/forvo-filename.ts';
import { tick } from 'svelte';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import { audioAttachment, isAudio } from '#lib/media/attach.ts';
import { playingForvoDownload, showingAttachment } from '#lib/media/show.ts';
import type { WithoutRecording } from '#lib/recording-messages.ts';
import { RECORDINGS_PAGE_URL } from '#lib/site.ts';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import ExternalLink from '../ui/ExternalLink.svelte';
import NewTabLink from '../ui/NewTabLink.svelte';
import FileSlot from './FileSlot.svelte';
import ListenButton from './ListenButton.svelte';
import RecordingCaution from './RecordingCaution.svelte';
import { createRecordingLookup } from './recording-lookup.svelte.ts';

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
  withoutRecording: WithoutRecording | undefined;
  // Whether a recording being dragged would land here.
  dropLandsHere: boolean;
} = $props();

const uid = $props.id();

let refusal: string | undefined = $state.raw();
let box: HTMLFieldSetElement;

const lookup = createRecordingLookup({
  spelling: () => spelling,
  pointed: () => pointed,
  audio: () => audio,
  setAudio: (next) => {
    audio = next;
    if (next !== undefined) refusal = undefined;
  },
});

async function pick(download: ForvoDownload) {
  await lookup.pick(download);
  await keepFocus();
}

// The control just used may be gone, which would send a keyboard back to the top of the page.
async function keepFocus() {
  await tick();
  if (document.activeElement === document.body) box.focus();
}

async function remove() {
  lookup.remove();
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
    lookup.attachOwn(attachment);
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

<svelte:window onfocus={lookup.lookUp} />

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
      <!-- Said, since a download the learner forgot about would otherwise attach unexplained. -->
      {#if audio.kind === 'new' && audio.foundFor !== undefined}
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
      {#if lookup.caution !== undefined}
        <div class="w-full"><RecordingCaution caution={lookup.caution} attached /></div>
      {/if}
    {:else}
      {#if lookup.pickup?.kind === 'choices'}
        <span id="{uid}-found" class="hint">Found in Downloads</span>
        <div class="w-full space-y-2">
          {#if lookup.caution !== undefined}
            <RecordingCaution caution={lookup.caution} attached={false} />
          {/if}
          <ul aria-labelledby="{uid}-found" class="space-y-1">
            {#each lookup.pickup.downloads as download (download.filename)}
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
          <span>Paste or drop {lookup.pickup?.kind === 'choices' ? 'another' : 'any'} MP3</span>
        </FileSlot>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="hint">or get one from</span>
          <ExternalLink
            label={LINKS.forvo.label}
            url={buildLinkUrl(LINKS.forvo, spelling)}
            blankInput={spellingInput}
          />
          <!-- Once for a verb's two boxes. Whoever has downloads to choose from knows how already. -->
          {#if form === 'word' && lookup.pickup?.kind !== 'choices'}
            <NewTabLink class="link text-sm" href={RECORDINGS_PAGE_URL}
              >How to get a recording</NewTabLink
            >
          {/if}
        </div>
      </div>
    {/if}
  </div>

  {#if lookup.pickup?.kind === 'unreadable'}
    <p class="hint">{lookup.pickup.message}</p>
  {:else if lookup.pickup?.kind === 'failed'}
    <ErrorMessage
      lead="The card helper couldn't get a recording from your Downloads folder."
      problem={lookup.pickup.problem}
    />
  {/if}

  {#if refusal !== undefined}
    <p role="alert" class="text-red-400">{refusal}</p>
  {/if}

  <!-- Not beside recordings to choose from, since choosing one comes first. -->
  {#if audio === undefined && lookup.pickup?.kind !== 'choices' && withoutRecording !== undefined}
    <div class="flex flex-wrap items-center gap-2">
      <p class="hint">{withoutRecording.message}</p>
      {#if withoutRecording.readAloud !== undefined}
        <ListenButton pointed={withoutRecording.readAloud} />
      {/if}
    </div>
  {/if}
</fieldset>
