<script lang="ts">
import { inputId, type LinkedInput } from '#lib/input-ids.ts';

let { input, name }: { input: LinkedInput; name: string } = $props();

const id = $derived(inputId(input));

// The input itself, or in a group such as chips or an attachment box, the chosen radio or else the
// first control.
function focusable(target: HTMLElement): HTMLElement | null {
  if (target.matches('input, select, textarea')) return target;
  return (
    target.querySelector<HTMLElement>('input:checked') ??
    target.querySelector<HTMLElement>('input, select, textarea, button')
  );
}

// To the middle of what the sticky save bar leaves of the window, which the bar's scroll padding
// marks out. The flash marks where the page went, since a chip or an attachment box shows no focus
// ring after a click.
function jump(event: MouseEvent) {
  const target = document.getElementById(id);
  if (target === null) return;
  event.preventDefault();
  target.scrollIntoView({ block: 'center' });
  focusable(target)?.focus({ preventScroll: true });
  target.animate(
    [
      { outline: '2px solid var(--color-sky-400)', outlineOffset: '4px' },
      { outline: '2px solid transparent', outlineOffset: '4px' },
    ],
    { duration: 1500, easing: 'ease-in' },
  );
}
</script>

<a href="#{id}" class="link" onclick={jump}>{name}</a>
