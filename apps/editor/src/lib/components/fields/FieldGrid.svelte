<script lang="ts">
import type { Snippet } from 'svelte';

let { children }: { children: Snippet } = $props();
</script>

<!-- Two columns pair a tricky form's prompt with its answer. Each `Field` spans three rows of this grid,
     for its label, help and input, with a prompt's images under the input, so help of different
     lengths still lines up a pair's textareas. -->
<div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
  {@render children()}
</div>
