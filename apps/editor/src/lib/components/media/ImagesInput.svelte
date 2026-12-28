<script lang="ts">
// Every copy of this widget listens on the window, and each acts only on the images it claims, so
// exactly one takes a paste or a drop. A paste goes by focus, because the human copies in another
// tab and comes back with the focus where they left it, often on the search link they clicked. A
// drop goes by where it lands.

import type { VariantPrompt } from '@anki-hebrew/anki/note-type.ts';
import type { Attachment } from '@anki-hebrew/card/attachments.ts';
import type { Snippet } from 'svelte';
import {
  encodeImages,
  imageFieldAt,
  isAudio,
  isImage,
  pastedFiles,
  showingAttachment,
  withAttached,
  wouldLeavePage,
} from '#lib/media/attach.ts';
import { shortcutKeys } from '#lib/shortcut.ts';

let {
  images = $bindable(),
  label,
  prompt,
  links,
}: {
  images: Attachment[];
  // Names the widget for screen readers, since every copy shows "Images".
  label: string;
  // The variant prompt these images follow, whose block, marked `data-image-field`, aims pastes and
  // drops here. Without one, these are the word's `Images`, which take whatever no block claims.
  prompt?: VariantPrompt;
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
  dropLandsHere = claimsDrag(event);
  if (dropLandsHere) event.preventDefault();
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

<fieldset
  aria-label={label}
  class={[
    'space-y-2 rounded-lg border border-dashed p-3',
    dropLandsHere ? 'border-sky-400 bg-sky-950/40' : 'border-taupe-700 bg-taupe-950/40',
  ]}
  {@attach followFocus}
>
  <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
    <span>Images</span>
    <span class="hint">Search for</span>
    {@render links()}
  </div>
  <div class="flex flex-wrap items-center gap-2">
    <span class="hint">Copy an image, and paste it here</span>
    <!-- Hidden in place, because pressing the mouse on “Choose files” can move the focus here, and a
         button that shifted then would miss the click. -->
    <kbd style:visibility={pasteLandsHere ? undefined : 'hidden'}>{pasteKeys}</kbd>
    <span class="flex items-center gap-2">
      <span class="hint">or</span>
      <label class="text-sm has-focus-visible:ring-2">
        Choose files
        <input class="sr-only" type="file" accept="image/*" multiple {onchange}>
      </label>
    </span>
  </div>

  {#if images.length > 0}
    <ul class="flex flex-wrap gap-2">
      <!-- Keyed by identity, not filename: Anki's own editor can leave one image twice in a field,
           and a loaded note keeps it, so the next save changes nothing the human didn't. -->
      {#each images as image, index (image)}
        <li class="relative">
          <img
            class="h-24 rounded-md border border-taupe-700"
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

  {#if refusal !== undefined}
    <p role="alert" class="text-red-400">{refusal}</p>
  {/if}
</fieldset>
