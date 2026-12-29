<script lang="ts">
import type { Snippet } from 'svelte';

let {
  href,
  class: className,
  children,
}: {
  href: string;
  class?: string;
  children: Snippet;
} = $props();
</script>

<!-- In a new tab, so that following a link never leaves the word in progress. -->
<a {href} class={className} target="_blank" rel="noreferrer">{@render children()}</a>
