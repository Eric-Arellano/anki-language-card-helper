import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { svelteTesting } from '@testing-library/svelte/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    host: '127.0.0.1',
    // `pnpm sandbox` sets it. Under `just sandbox-anki-dev` the page asks over Anki's bridge instead.
    // Never a real Anki: nothing here checks which site sent a request.
    proxy: process.env.SANDBOX_URL ? { '/api/': process.env.SANDBOX_URL } : undefined,
  },

  // The licenses of the packages bundled into the page, which most of them ask to travel with it.
  build: { license: { fileName: 'licenses.md' } },

  plugins: [
    tailwindcss(),
    sveltekit({
      compilerOptions: {
        // Runes mode for our code only, not libraries. Removable in Svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
      },
      // Only the add-on reaches Anthropic, and the page asks it over Anki's bridge. So a script that
      // got into the page can't send Claude's answers, or the learner's cards, by `fetch` to anywhere
      // else. `pnpm sandbox` and the screenshot tests answer the page from its own origin.
      csp: { directives: { 'connect-src': ['self'] } },
      // The screenshot tests build into a folder of their own.
      adapter: adapter({ pages: process.env.BUILD_DIR ?? 'build' }),
    }),
    // Resolves Svelte's browser build under Vitest and unmounts components after each test.
    svelteTesting(),
  ],
  test: {
    expect: { requireAssertions: true },
    // Only print logs for tests that fail.
    silent: 'passed-only',
    // Component tests opt into jsdom with a `@vitest-environment jsdom` comment.
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    env: { VITE_TYPING_PAUSE_MS: '10' },
    // Undoes every `vi.stubGlobal` after each test, so one test's `fetch` mock can't leak.
    unstubGlobals: true,
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'evals/**/*.test.ts'],
  },
});
