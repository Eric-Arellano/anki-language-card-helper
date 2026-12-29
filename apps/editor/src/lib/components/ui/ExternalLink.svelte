<script lang="ts">
import NewTabLink from './NewTabLink.svelte';

let {
  label,
  url,
  blankInput,
  note,
  lang,
}: {
  label: string;
  // A word on what the link will find, like "no entry".
  note?: string;
  // The label's language, when it is the text searched.
  lang?: string;
} & (
  | { url: string; blankInput?: undefined }
  // `url` is `undefined` while the input the link searches with is blank, and `blankInput` is how
  // the tooltip names that input.
  | { url: string | undefined; blankInput: string }
) = $props();
</script>

<!-- The arrow out of the page is the cue for a site that opens in another tab. -->
{#snippet externalIcon()}
  <svg
    class="size-3.5 shrink-0"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M9 3h4v4M13 3 7 9M11 9.5V13H3V5h3.5" />
  </svg>
{/snippet}

{#if url === undefined}
  <span
    class="inline-flex cursor-not-allowed items-center gap-1 text-taupe-500"
    title="Type the {blankInput} first"
    {lang}
  >
    {label}
    {@render externalIcon()}
  </span>
{:else}
  <NewTabLink class="group inline-flex items-center gap-1 text-sky-400" href={url}>
    <span
      class="underline decoration-sky-400/40 underline-offset-4 group-hover:decoration-sky-400"
      {lang}
      >{label}</span
    >
    {#if note !== undefined}
      <span class="text-sm text-taupe-400">· {note}</span>
    {/if}
    {@render externalIcon()}
  </NewTabLink>
{/if}
