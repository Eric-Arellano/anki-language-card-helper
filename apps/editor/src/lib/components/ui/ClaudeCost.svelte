<script lang="ts">
let { id, cost }: { id: string; cost: string } = $props();
</script>

<!-- Left out of the button's name, so it is still found by its words, and given as the button's
     description through `id` instead. -->
<span {id} aria-hidden="true" class="text-xs font-normal opacity-70">{cost}</span>
