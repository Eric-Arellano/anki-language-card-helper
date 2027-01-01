<script lang="ts">
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import ExternalLink from '../ui/ExternalLink.svelte';

let {
  searches,
  blankInput,
}: {
  searches: readonly string[];
  // How the tooltip names the input that the searches come from, while it is blank.
  blankInput: string;
} = $props();
</script>

<!-- One link that is grayed out while there is nothing to search for. -->
{#each searches.length === 0 ? [''] : searches as search, index (index)}
  <ExternalLink
    label={search || LINKS['images-en'].label}
    url={buildLinkUrl(LINKS['images-en'], search)}
    {blankInput}
  />
{/each}
