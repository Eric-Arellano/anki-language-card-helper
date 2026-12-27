<script lang="ts">
import { ADDING_WORDS_PAGE_URL } from '#lib/site.ts';
import ExternalLink from './ui/ExternalLink.svelte';

let {
  settingsOpen,
  onsettings,
}: {
  settingsOpen: boolean;
  onsettings: () => void;
} = $props();
</script>

<!-- What isn't about the word, kept quiet beside it. An item is as tall as the bar, so the line under
     the one that's open covers the bar's own. It stays on screen, since a learner may want the guide
     anywhere in a long form. `layout.css` keeps what the page scrolls to out from under it. -->
<nav aria-label="Card helper" class="sticky top-0 z-10 border-b border-taupe-800 bg-taupe-950">
  <div class="mx-auto flex h-12 max-w-240 items-stretch justify-end gap-6 px-4 text-sm">
    <div class="flex items-center font-medium">
      <ExternalLink label="Guide" url={ADDING_WORDS_PAGE_URL} />
    </div>
    <button
      type="button"
      class={[
        '-mb-px flex items-center gap-1.5 rounded-none border-0 border-b-2 bg-transparent p-0 font-medium hover:bg-transparent',
        settingsOpen
          ? 'border-sky-500 text-taupe-50'
          : 'border-transparent text-taupe-400 hover:text-taupe-100',
      ]}
      aria-current={settingsOpen ? 'page' : undefined}
      onclick={onsettings}
    >
      <svg
        class="size-4 shrink-0"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M2 5h6.5M12.5 5H14M2 11h1.5M7.5 11H14" />
        <circle cx="10.5" cy="5" r="2" />
        <circle cx="5.5" cy="11" r="2" />
      </svg>
      Settings
    </button>
  </div>
</nav>
