// The `test` every spec imports. Each worker has a sandbox Anki of its own, which serves the built
// editor and answers it with the add-on's own code. So specs run in parallel, and each test starts
// from the Anki its `anki` option names.
import type { ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { test as base } from '@playwright/test';
import { type SandboxAnki, startSandboxAnki } from '../../scripts/sandbox-anki.ts';

// The starter deck alone, or a scenario from `tests/scenarios/`.
type Anki = 'starter deck' | { scenario: string };

// The container's browser runs on Linux. Presented as a Mac, the editor writes its shortcuts with
// ⌘, as most of the images show them. `src/lib/shortcut.ts` reads only the system from it.
export const USER_AGENTS = {
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
  windows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
};

export const test = base.extend<{ anki: Anki }, { sandbox: SandboxAnki }>({
  anki: ['starter deck', { option: true }],
  userAgent: USER_AGENTS.mac,

  connectOptions: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright requires the destructuring.
    async ({}, use) => {
      await use({
        wsEndpoint: fromSetup('SCREENSHOTS_BROWSER'),
        // The browser reaches the sandbox, on the host's loopback, through this connection.
        exposeNetwork: '<loopback>',
      });
    },
    { scope: 'worker' },
  ],

  sandbox: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright requires the destructuring.
    async ({}, use) => {
      const sandbox = await startSandboxAnki({
        dictionaryIndex: fromSetup('SCREENSHOTS_DICTIONARY_INDEX'),
        editorBuild: fromSetup('SCREENSHOTS_EDITOR_BUILD'),
      });
      try {
        await use(sandbox);
      } finally {
        await stop(sandbox.process);
      }
    },
    { scope: 'worker' },
  ],

  // The editor the page opens at `/`, with the Anki behind it set up for this test.
  baseURL: async ({ anki, sandbox }, use) => {
    await reset(sandbox.url, anki === 'starter deck' ? undefined : anki.scenario);
    await use(sandbox.url);
  },
});

async function reset(sandboxUrl: string, scenario: string | undefined): Promise<void> {
  const response = await fetch(`${sandboxUrl}/sandbox/reset`, {
    method: 'POST',
    body: JSON.stringify({ scenario }),
  });
  if (!response.ok) throw new Error(`The sandbox didn't reset: ${await response.text()}`);
}

async function stop(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill('SIGTERM');
  await exited;
}

function fromSetup(name: string): string {
  const value = process.env[name];
  if (value === undefined) throw new Error(`${name} is unset. Run the specs with pnpm.`);
  return value;
}
