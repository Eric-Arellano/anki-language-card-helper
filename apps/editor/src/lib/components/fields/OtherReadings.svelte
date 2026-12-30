<script lang="ts">
import type { OtherReadings } from './reading-hint.svelte.ts';

let { others }: { others: OtherReadings | undefined } = $props();
</script>

<!-- Present from the start, so a screen reader announces what arrives in it. -->
<div aria-live="polite">
  {#if others !== undefined}
    <div class="hint mb-1">
      <p>
        Without niqqud, <bdi lang="he" class="font-hebrew text-base">{others.word}</bdi> could also
        be read as:
      </p>
      <ul class="list-disc ps-5">
        {#each others.homographs as { pointed, form, definitions }, index (index)}
          <!-- Larger than the text, since only the niqqud tells these words apart. -->
          <li>
            <bdi lang="he" class="font-hebrew text-xl">{pointed}</bdi>,
            {#if form !== undefined}
              the {form === 'present for he' ? 'present' : 'past'} tense of
            {/if}
            <!-- The first only, as Wiktionary's entries show when picking one. -->
            “{definitions[0]}”
            {#if form === 'past for she'}
              for “she”
            {/if}
          </li>
        {/each}
      </ul>
    </div>
  {/if}
</div>
