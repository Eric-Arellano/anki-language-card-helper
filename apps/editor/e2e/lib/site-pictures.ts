// How a picture for the site and the README is taken, and where `pnpm showcase` writes it. They are
// crops chosen to explain, not to guard, so nothing compares them: rerun it when they would mislead,
// then reread each image's alt text against what it now shows.
//
// Everything is the sandbox's, like the gate: its notes, the Wiktionary fixture, Claude's recorded
// replies and the pictures of `tests/fixtures/media/`, which are ours to publish.
//
// *Rejected: a silent clip of a card being made, because it was awkward to play and pause on a phone,
// and a visitor couldn't skim it.*
import { fileURLToPath } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { compress } from './screenshots.ts';

export function showcaseFile(filename: string): string {
  return fileURLToPath(new URL(`../../../docs/src/assets/showcase/${filename}`, import.meta.url));
}

export async function savePicture(target: Page | Locator, name: string): Promise<void> {
  const file = showcaseFile(`${name}.png`);
  await target.screenshot({ path: file });
  await compress(file);
}

/**
 * Saves the page's width from the top of `first` to the bottom of `last`, with a little room. `inset` is
 * what it leaves out at each side, by default up to the inside of a section's border.
 */
export async function saveBetween(
  first: Locator,
  last: Locator,
  name: string,
  { inset = 17 }: { inset?: number } = {},
): Promise<void> {
  const page = first.page();
  const window = page.viewportSize();
  const [top, bottom] = [await first.boundingBox(), await last.boundingBox()];
  if (!window || !top || !bottom) throw new Error(`Nothing to show in ${name}`);
  const margin = 7;
  const file = showcaseFile(`${name}.png`);
  await page.screenshot({
    path: file,
    clip: {
      x: inset,
      y: top.y - margin,
      width: window.width - 2 * inset,
      height: bottom.y + bottom.height - top.y + 2 * margin,
    },
  });
  await compress(file);
}
