import { execFile } from 'node:child_process';
import { rename, rm, stat } from 'node:fs/promises';
import { basename } from 'node:path';
import { promisify } from 'node:util';
import { expect, type Locator, type Page, test } from '@playwright/test';

const run = promisify(execFile);

// Mobile guards a narrow Anki window or browser tab, not a phone: AnkiMobile runs no add-ons. The
// layout changes only at Tailwind's `sm:`, 640px, so no width between adds a layout.
export const WIDTHS = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
} as const;

type Width = keyof typeof WIDTHS;
type Viewport = { width: number; height: number };

type Region = Locator | readonly Locator[];

// Taller than any region, and the same for all of them. The save bar caps its review at a share of
// the window's height, so a window as tall as the page would let the rest of the page change it.
const REGION_WINDOW_HEIGHT = 2000;

// Shows a focus ring and the edge that `ChangedFrom.svelte` draws, which both sit outside the
// element's own box.
const REGION_MARGIN = 12;

/** Compares `target` with its committed image at each of `widths`, as
 * `__screenshots__/<spec>/<name>.<width>.png`. Several locators make one image that holds them all.
 *
 * Capture only what the state changes, such as one field, so that an image changes only when its
 * own state does. One image of each section shows how its fields sit together. */
export async function expectScreenshots(
  target: Page | Region,
  name: string,
  widths: readonly Width[] = ['desktop', 'mobile'],
): Promise<void> {
  const spec = basename(test.info().file, '.screenshot.ts');
  for (const width of widths) {
    const path = [spec, `${name}.${width}.png`];
    // Without `kind: 'screenshot'`, whose form flattens the folders into the name. The path is the
    // same, as long as the config gives screenshots no template of their own.
    const file = test.info().snapshotPath(...path);
    const before = await modified(file);
    // Left where a spec last clicked, the mouse would hover over whatever moved under it.
    await ('goto' in target ? target : pageOf(target)).mouse.move(0, 0);
    if ('goto' in target) await comparePage(target, path, WIDTHS[width]);
    else await compareRegion('page' in target ? [target] : target, path, WIDTHS[width]);
    if ((await modified(file)) !== before) await compress(file);
  }
}

function pageOf(region: Region): Page {
  const locator = 'page' in region ? region : region[0];
  if (locator === undefined) throw new Error('No locator to capture');
  return locator.page();
}

async function comparePage(page: Page, path: string[], viewport: Viewport): Promise<void> {
  await fitWindowToPage(page, viewport);
  await expect.soft(page).toHaveScreenshot(path);
  // So nothing after the capture runs at another size unawares.
  await page.setViewportSize(WIDTHS.desktop);
}

async function compareRegion(
  region: readonly Locator[],
  path: string[],
  { width }: Viewport,
): Promise<void> {
  const page = pageOf(region);
  await page.setViewportSize({ width, height: REGION_WINDOW_HEIGHT });
  await setApart(region);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.soft(page).toHaveScreenshot(path, { clip: await boxAround(region) });
  await putBack(page);
  await page.setViewportSize(WIDTHS.desktop);
}

/** Moves everything else off the page, until `putBack`.
 *
 * Chromium draws a rounded or dashed edge a shade differently depending on where on the page it is.
 * So without this, a line added to one section changes the images of every section below it, in
 * pixels nobody can see. */
async function setApart(region: readonly Locator[]): Promise<void> {
  for (const locator of region) {
    await locator.evaluate((element) => element.setAttribute('data-captured', ''));
  }
  await pageOf(region).evaluate(() => {
    const captured = Array.from(document.querySelectorAll('[data-captured]'));
    function holdsCaptured(element: Element | null) {
      return captured.some((one) => element !== one && element?.contains(one));
    }
    for (const element of document.body.querySelectorAll('*')) {
      if (!holdsCaptured(element.parentElement)) continue;
      if (holdsCaptured(element) || captured.includes(element)) continue;
      element.setAttribute('data-set-aside', '');
    }
    // Off the page rather than hidden, since hiding the focused input would take its focus. By `inset`,
    // since the save bar also has a `bottom`, and would stretch from there up to its new `top`.
    const style = document.createElement('style');
    style.id = 'set-apart';
    style.textContent =
      '[data-set-aside] { position: fixed !important; inset: -100000px auto auto !important; }';
    document.head.append(style);
  });
}

async function putBack(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.getElementById('set-apart')?.remove();
    for (const name of ['data-captured', 'data-set-aside']) {
      for (const element of document.querySelectorAll(`[${name}]`)) element.removeAttribute(name);
    }
  });
}

/** The box that holds all of `region`, with a margin, in whole pixels. */
async function boxAround(region: readonly Locator[]) {
  const boxes = await Promise.all(
    region.map(async (locator) => {
      const box = await locator.boundingBox();
      if (box === null) throw new Error(`Not on the page: ${locator}`);
      return box;
    }),
  );
  const left = Math.floor(Math.min(...boxes.map(({ x }) => x))) - REGION_MARGIN;
  const top = Math.floor(Math.min(...boxes.map(({ y }) => y))) - REGION_MARGIN;
  const right = Math.ceil(Math.max(...boxes.map(({ x, width }) => x + width))) + REGION_MARGIN;
  const bottom = Math.ceil(Math.max(...boxes.map(({ y, height }) => y + height))) + REGION_MARGIN;
  if (bottom > REGION_WINDOW_HEIGHT) throw new Error(`Taller than the window: ${region.join()}`);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Makes the window as tall as the page, at least `viewport`, and scrolls it to the top. */
export async function fitWindowToPage(page: Page, viewport: Viewport): Promise<void> {
  // So the sticky save bar rests at the page's end. In a shorter window it covers whatever section
  // sits at the window's bottom edge, and a full-page capture leaves it where that edge was, over
  // the middle of the page.
  await page.setViewportSize(viewport);
  // Rounded up from the page's exact height, which `scrollHeight` rounds to the nearest pixel: a
  // window a fraction shorter still scrolls by that fraction, and text drawn a fraction of a pixel
  // lower rasterizes differently.
  const height = await page.evaluate(() =>
    Math.ceil(document.documentElement.getBoundingClientRect().height),
  );
  await page.setViewportSize({ width: viewport.width, height: Math.max(height, viewport.height) });
  // From the top, wherever the spec last scrolled to.
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function modified(file: string): Promise<number | undefined> {
  return (await stat(file).catch(() => undefined))?.mtimeMs;
}

/** Shrinks an image this run wrote, losslessly, since the comparison is of decoded pixels.
 *
 * Only what a run wrote, in the worker that wrote it, so a run that writes nothing pays nothing.
 * `--opt 4`, since on these images `max` took three times as long to save no more. Written beside
 * the image and renamed over it, so a concurrent run never reads half an image. */
export async function compress(file: string): Promise<void> {
  const compressed = `${file}.${process.pid}.tmp`;
  try {
    await run('oxipng', ['--quiet', '--opt', '4', '--strip', 'safe', '--out', compressed, file]);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    // Deleted, so the next run writes it again rather than an uncompressed image landing in git.
    await rm(file);
    throw new Error('Writing a screenshot needs oxipng, to compress it: brew install oxipng');
  }
  await rename(compressed, file);
}
