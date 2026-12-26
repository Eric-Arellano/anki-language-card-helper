// The browser every screenshot is taken by: Playwright's own image, pinned, so a Mac and CI
// rasterize alike. Only the browser runs in it. The specs, the editor and the sandbox stay on the
// host, and the browser reaches them through the Playwright connection (`exposeNetwork` in
// `../lib/test.ts`).
//
// One container serves every run on the machine, from any worktree or session, and outlives them,
// so a run pays its startup only once. It is named for the image, so a worktree on another
// Playwright version gets a container of its own rather than replacing one in use.
// `docker rm --force` it to free its memory.
import { execFile } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import { withLock } from './lock.ts';

const run = promisify(execFile);

// The `@playwright/test` catalog pin in `pnpm-workspace.yaml`: Playwright refuses to connect a
// client to a server of another version, so bump them together. The digest is the image's
// linux/arm64 manifest, which an Apple Silicon Mac and CI's arm runner run natively. An x86
// machine emulates it, slowly, rather than rasterizing differently.
// **Open:** Dependabot bumps `@playwright/test` but not this digest, so its PR fails to connect.
// Either Dependabot ignores the package, or a check fails when the two versions disagree.
const PLAYWRIGHT_VERSION = '1.66.0';
const IMAGE = `mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble@sha256:c1fb3770019231be1c20b1c336c79af0ab611759a45e30923f9cbaeb50d73d1c`;
const CONTAINER = `anki-hebrew-screenshots-${PLAYWRIGHT_VERSION}`;
const SERVER_PORT = 3000;
// `--unsafe` lets a client pass Chromium flags, which `BROWSER_ARGS` needs.
const SERVER_COMMAND = `npx -y playwright-core@${PLAYWRIGHT_VERSION} run-server --port ${SERVER_PORT} --host 0.0.0.0 --unsafe`;

// After a repaint Chromium re-rasterizes only part of a tile, which leaves the antialiased edges
// of whatever was last typed into or clicked a shade off from a full raster, on some runs and not
// others. An exact comparison fails on that shade.
export const BROWSER_ARGS = ['--disable-partial-raster'];

// The first run on a machine pulls an image of a couple of gigabytes.
const STARTUP_TIMEOUT_MS = 600_000;

/** The browser server's endpoint, once the container serves it. */
export async function startBrowserContainer(): Promise<string> {
  // A run that finds the lock waits, then reuses the container the holder started.
  return await withLock(`${CONTAINER}.lock`, async () => {
    const running = await serving();
    if (running !== undefined) return running;

    // Absent, stopped, or half started by a run that was killed: start over. `--rm` removes it
    // when it stops.
    await run('docker', ['rm', '--force', CONTAINER]).catch(() => undefined);
    await run('docker', [
      'run',
      '--detach',
      '--rm',
      `--name=${CONTAINER}`,
      '--platform=linux/arm64',
      // Reaps the processes Chromium leaves behind.
      '--init',
      // Chromium's tabs crash in a container's default 64 MB of shared memory.
      '--ipc=host',
      '--user=pwuser',
      '--workdir=/home/pwuser',
      // A port Docker picks, on loopback alone: this socket drives a browser.
      `--publish=127.0.0.1::${SERVER_PORT}`,
      '--entrypoint=/bin/sh',
      IMAGE,
      '-c',
      SERVER_COMMAND,
    ]);
    return await untilServing();
  });
}

async function untilServing(): Promise<string> {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const endpoint = await serving();
    if (endpoint !== undefined) return endpoint;
    const { stdout } = await run('docker', [
      'inspect',
      '--format={{.State.Running}}',
      CONTAINER,
    ]).catch(() => ({ stdout: 'false' }));
    if (stdout.trim() !== 'true') {
      const logs = await run('docker', ['logs', CONTAINER]).then(
        ({ stdout, stderr }) => stdout + stderr,
        () => '',
      );
      throw new Error(`The screenshots' browser container stopped before it served.\n${logs}`);
    }
    await sleep(250);
  }
  throw new Error(
    `The screenshots' browser container didn't serve within ${STARTUP_TIMEOUT_MS} ms.`,
  );
}

/** The endpoint, when the container runs and its browser server answers. */
async function serving(): Promise<string | undefined> {
  const port = await run('docker', ['port', CONTAINER, `${SERVER_PORT}/tcp`]).then(
    ({ stdout }) => stdout.trim().split('\n')[0]?.split(':').at(-1),
    () => undefined,
  );
  if (!port) return undefined;
  // Docker's published port accepts a connection before the server behind it listens, so only an
  // HTTP answer counts.
  try {
    await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(2_000) });
    return `ws://127.0.0.1:${port}/`;
  } catch {
    return undefined;
  }
}
