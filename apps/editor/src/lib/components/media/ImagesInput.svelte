<script lang="ts">
// Every copy of this widget listens on the window, and each acts only on the images it claims, so
// exactly one takes a paste or a drop. A paste goes by focus, because the learner copies in another
// tab and comes back with the focus where they left it, often on the search link they clicked. A
// drop goes by where it lands.

import type { TrickyFormPrompt } from '@anki-hebrew/anki/note-type.ts';
import type { Attachment } from '@anki-hebrew/card/attachments.ts';
import type { Snippet } from 'svelte';
import { encodeImages, isAudio, isImage, pastedFiles, withAttached } from '#lib/media/attach.ts';
import { draggedKinds, imageFieldAt, wouldLeavePage } from '#lib/media/drop-target.ts';
import { showingAttachment } from '#lib/media/show.ts';
import { shortcutKeys } from '#lib/shortcut.ts';
import FileSlot from './FileSlot.svelte';

let {
  images = $bindable(),
  label,
  prompt,
  links,
}: {
  images: Attachment[];
  // Names the widget for screen readers.
  label: string;
  // The tricky form prompt these images follow, whose block, marked `data-image-field`, aims pastes and
  // drops here. Without one, these are the word's `Images`, which take whatever no block claims.
  prompt?: TrickyFormPrompt;
  // Searches for an image to paste here.
  links: Snippet;
} = $props();

let refusal: string | undefined = $state.raw();
let dropLandsHere = $state(false);
let pasteLandsHere = $state(false);

function claims(element: EventTarget | null) {
  return imageFieldAt(element) === prompt;
}

async function attach(files: readonly File[]) {
  refusal = undefined;
  const result = await encodeImages(files);
  refusal = result.refusal;
  // Read after the wait, so an image removed while these encoded stays removed.
  images = withAttached(images, result.encoded);
}

function onpaste(event: ClipboardEvent) {
  if (!claims(document.activeElement)) return;
  const files = pastedFiles(event.clipboardData).filter(isImage);
  if (files.length === 0) return;
  event.preventDefault();
  attach(files);
}

function followFocus() {
  pasteLandsHere = claims(document.activeElement);
}

// While focus moves, the element losing it is no longer active, so read where it is going. Leaving
// the window has no such target and keeps the active element, which is where a paste will land.
function onfocusout(event: FocusEvent) {
  pasteLandsHere = claims(event.relatedTarget ?? document.activeElement);
}

// The whole page takes a drop, because one that misses would lose the draft.
function claimsDrag(event: DragEvent) {
  return wouldLeavePage(event) && claims(event.target);
}

function ondragover(event: DragEvent) {
  const claimed = claimsDrag(event);
  // Every drag, a recording's too, since `AudioInputs` leaves this to the images.
  if (claimed) event.preventDefault();
  dropLandsHere = claimed && draggedKinds(event).images;
}

function ondragleave(event: DragEvent) {
  if (event.relatedTarget === null) dropLandsHere = false;
}

function ondrop(event: DragEvent) {
  dropLandsHere = false;
  if (!claimsDrag(event)) return;
  event.preventDefault();

  const files = [...(event.dataTransfer?.files ?? [])];
  if (files.length === 0) {
    // Dragging from a web page can carry only the URL, and the tool never fetches.
    refusal =
      'The page you dragged from sent only a link, not the image. Copy the image, then paste it here.';
    return;
  }
  // Audio has a widget of its own, wherever it lands.
  const imageFiles = files.filter((file) => !isAudio(file));
  if (imageFiles.length > 0) attach(imageFiles);
}

function onchange(event: Event & { currentTarget: HTMLInputElement }) {
  attach([...(event.currentTarget.files ?? [])]);
  // Otherwise picking the same file again, after removing it, fires no change.
  event.currentTarget.value = '';
}

const pasteKeys = shortcutKeys('V', navigator.userAgent);
</script>

<svelte:window {onpaste} onfocusin={followFocus} {onfocusout} {ondragover} {ondragleave} {ondrop} />

<fieldset aria-label={label} class="min-w-0 space-y-2" {@attach followFocus}>
  <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
    {#if images.length > 0}
      <ul class="flex flex-wrap gap-2">
        <!-- Keyed by identity, not filename: Anki's own editor can leave one image twice in a field,
             and a loaded note keeps it, so the next save changes nothing the learner didn't. -->
        {#each images as image, index (image)}
          <li class="relative">
            <img
              class="h-18 rounded-md border border-taupe-700"
              alt="Attachment {index + 1}"
              {@attach showingAttachment(image)}
            >
            <button
              type="button"
              class="absolute top-1 right-1 h-6 w-6 p-0 leading-none"
              aria-label="Remove image {index + 1}"
              onclick={() => (images = images.toSpliced(index, 1))}
            >
              ×
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    <FileSlot pickerLabel="Choose files" accept="image/*" multiple {onchange} {dropLandsHere}>
      <span>{images.length > 0 ? 'Add another' : 'Paste or drop any image'}</span>
      <!-- Hidden in place, because pressing the mouse on “Choose files” can move the focus here, and
           a button that shifted then would miss the click. -->
      <kbd style:visibility={pasteLandsHere ? undefined : 'hidden'}>{pasteKeys}</kbd>
    </FileSlot>
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="hint">or search for</span>
      {@render links()}
    </div>
  </div>

  {#if refusal !== undefined}
    <p role="alert" class="text-red-400">{refusal}</p>
  {/if}
</fieldset>
