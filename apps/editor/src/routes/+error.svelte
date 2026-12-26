<script lang="ts">
import ErrorMessage from '#lib/components/ui/ErrorMessage.svelte';
import type { ErrorProps } from './$types';

let { error }: ErrorProps = $props();
</script>

<svelte:head>
  <title>Hebrew card helper</title>
</svelte:head>

<main class="mx-auto max-w-240 px-4 pt-4">
  <ErrorMessage lead="The card helper couldn't open." problem={error}>
    <!-- Closing Anki's window only hides the page, so opening it again wouldn't load the page. -->
    <button type="button" class="text-sm" onclick={() => location.reload()}>Try again</button>
  </ErrorMessage>
</main>
