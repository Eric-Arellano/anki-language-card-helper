// `pnpm sandbox [scenario]`: the editor, hot-reloading in a browser, against a throwaway Anki that
// answers the page with the add-on's own code. It has the fixture dictionary and its own Forvo
// folder, so it can add and save notes without touching the human's collection.
// Each run picks its own ports, so every worktree can run one. Stopping it, or either half
// exiting, stops the other and deletes everything it made, the sandbox's collection included.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { type SandboxAnki, startSandboxAnki } from './sandbox-anki.ts';

const scenario = process.argv[2];

const index = await buildFixtureIndex();
let sandboxAnki: SandboxAnki;
try {
  sandboxAnki = await startSandboxAnki({ scenario, dictionaryIndex: index.index });
} catch (error) {
  index.remove();
  console.error((error as Error).message);
  process.exit(1);
}
const { process: sandbox, url: sandboxUrl, forvoDownloads } = sandboxAnki;

const scenarios = readdirSync('../../tests/scenarios')
  .filter((name) => name.endsWith('.json'))
  .map((name) => name.slice(0, -'.json'.length));
const resetBody = scenario ? `{"scenario": "${scenario}"}` : '{}';
console.log(`
Sandbox Anki at ${sandboxUrl}, holding ${scenario ? `scenario ${scenario}` : 'the starter deck alone'}.
  It is a throwaway collection. Your own Anki is untouched and may stay open.
  The dictionary is the test fixture's, a few dozen words. Its pictures are from
  Wikimedia Commons, and each recording is a tone. Forvo downloads are read from this folder, which
  the scenario fills:
  ${forvoDownloads}
  Claude answers with the replies the scenario queues, recorded from real calls, so nothing
  bills your key.

  Start over:  curl -X POST ${sandboxUrl}/sandbox/reset -d '${resetBody}'
  Scenarios:   ${scenarios.join(', ')}, in tests/scenarios/
  Stop:        Ctrl-C, which deletes the collection.
`);

const editor = spawn('vite', ['dev'], {
  env: { ...process.env, SANDBOX_URL: sandboxUrl },
  stdio: 'inherit',
});

let stopping = false;
function stop(exitCode: number) {
  if (stopping) return;
  stopping = true;
  // SIGTERM is what has the sandbox delete its collection and its Forvo folder.
  for (const child of [sandbox, editor]) {
    if (child.exitCode === null) child.kill('SIGTERM');
  }
  index.remove();
  process.exitCode = exitCode;
}

sandbox.on('exit', (code) => {
  if (!stopping) console.error('The sandbox Anki stopped, so the editor stops too.');
  stop(code ?? 1);
});
editor.on('exit', (code) => stop(code ?? 0));
// Ctrl-C reaches both children too, since they share the terminal's process group.
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
