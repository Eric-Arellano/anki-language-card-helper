<script lang="ts">
let {
  words,
  type = 'conjunction',
}: {
  // Hebrew words, to list in an English sentence.
  words: readonly string[];
  // Whether “and” or “or” joins them.
  type?: 'conjunction' | 'disjunction';
} = $props();

const parts = $derived(new Intl.ListFormat('en', { type }).formatToParts(words));
</script>

{#each parts as part, index (index)}
  {#if part.type === 'element'}
    <bdi lang="he" class="font-hebrew text-base">{part.value}</bdi>
  {:else}
    {part.value}
  {/if}
{/each}
