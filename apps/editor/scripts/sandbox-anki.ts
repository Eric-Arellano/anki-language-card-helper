// The sandbox Anki (`apps/addon/src/hebrew_editor_dev/sandbox/`), started for `pnpm sandbox` and for
// each worker of the screenshot tests. It picks its own port, so any number can run at once.
import { type ChildProcess, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const ADDON = fileURLToPath(new URL('../../addon', import.meta.url));

export type SandboxAnki = {
  process: ChildProcess;
  url: string;
  // The folder Forvo downloads are read from, which each reset refills.
  forvoDownloads: string;
};

type SandboxOptions = {
  // The starter deck alone without one.
  scenario?: string;
  // What words are looked up in.
  dictionaryIndex: string;
  // The built editor, to serve beside the answers.
  editorBuild?: string;
};

/** Starts the sandbox, and resolves once it serves. SIGTERM is what has it delete its collection and
 * its Forvo folder. */
export function startSandboxAnki({
  scenario,
  dictionaryIndex,
  editorBuild,
}: SandboxOptions): Promise<SandboxAnki> {
  const child = spawn(
    'uv',
    [
      ...['run', '--project', ADDON, 'sandbox'],
      ...(scenario ? [scenario] : []),
      ...['--dictionary-index', dictionaryIndex],
      ...(editorBuild ? ['--editor-build', editorBuild] : []),
    ],
    {
      // uv uses apps/addon/.venv whatever virtualenv the shell has active, and warns about the one it
      // ignores. The sandbox's own errors pass straight through.
      env: { ...process.env, VIRTUAL_ENV: '' },
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );
  return new Promise((resolve, reject) => {
    child.once('error', (error: NodeJS.ErrnoException) => {
      reject(
        new Error(
          error.code === 'ENOENT'
            ? 'The sandbox Anki needs uv: https://docs.astral.sh/uv/'
            : `Couldn't start the sandbox Anki: ${error.message}`,
        ),
      );
    });
    // The sandbox prints its URL, then its Forvo folder. Any later line is read and dropped, so the
    // pipe never fills.
    let url: string | undefined;
    const lines = createInterface({ input: child.stdout });
    lines.on('line', (line) => {
      if (url === undefined) url = line;
      else resolve({ process: child, url, forvoDownloads: line });
    });
    // The sandbox already said why on stderr, such as a scenario that doesn't exist.
    lines.once('close', () =>
      reject(new Error('The sandbox Anki stopped before it started serving.')),
    );
  });
}
