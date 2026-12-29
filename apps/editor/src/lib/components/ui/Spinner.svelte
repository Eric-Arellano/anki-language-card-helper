<script lang="ts">
let {
  class: colors,
}: {
  // The ring's color, and its top's, which is what seems to turn.
  class: string;
} = $props();
</script>

<!-- Hidden from screen readers, so say in words what is under way. -->
<span class={['size-4 animate-spin rounded-full border-2', colors]} aria-hidden="true"></span>
