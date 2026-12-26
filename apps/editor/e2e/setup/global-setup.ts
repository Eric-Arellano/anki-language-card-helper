// What every worker shares: the browser container, the editor built once, and the fixture
// dictionary's index. Each lands in a folder of its own, so concurrent runs never share one. The
// workers read where through the environment, which they inherit from this process.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { startBrowserContainer } from './browser-container.ts';
import { withLock } from './lock.ts';

const run = promisify(execFile);
const EDITOR = fileURLToPath(new URL('../..', import.meta.url));

export default async function globalSetup(): Promise<() => Promise<void>> {
  const [browser, build, dictionary] = await Promise.all([
    startBrowserContainer(),
    buildEditor(),
    buildFixtureIndex(),
  ]);
  process.env.SCREENSHOTS_BROWSER = browser;
  process.env.SCREENSHOTS_EDITOR_BUILD = build;
  process.env.SCREENSHOTS_DICTIONARY_INDEX = dictionary.index;
  return async () => {
    await rm(build, { recursive: true, force: true });
    dictionary.remove();
  };
}

/** The production build, as a learner runs it but for a shorter pause in typing. */
async function buildEditor(): Promise<string> {
  const build = await mkdtemp(join(tmpdir(), 'anki-hebrew-editor-'));
  // Every build in a worktree passes through its `.svelte-kit/output`, so two at once would mix.
  const worktree = createHash('sha256').update(EDITOR).digest('hex').slice(0, 12);
  await withLock(`anki-hebrew-editor-build-${worktree}.lock`, async () => {
    try {
      await run('vite', ['build'], {
        cwd: EDITOR,
        env: { ...process.env, BUILD_DIR: build, VITE_TYPING_PAUSE_MS: '10' },
      });
    } catch (error) {
      const { stdout, stderr } = error as { stdout?: string; stderr?: string };
      throw new Error(`The editor didn't build.\n${stdout ?? ''}${stderr ?? ''}`);
    }
  });
  return build;
}
