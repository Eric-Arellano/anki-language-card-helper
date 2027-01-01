// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import type { CheckUp } from '#lib/api/anki/check-up.ts';
// Before the component, since `stub-addon.ts` mocks modules.
import { type AddonReplies, heldReply, nothingToFix, stubAddon } from '../testing/stub-addon.ts';
import AnkiCheckUp from './AnkiCheckUp.svelte';

const fsrsIsOff: CheckUp = { ...nothingToFix, fsrsIsOff: true };
const hebrewOnDefault: CheckUp = { ...nothingToFix, decksOnDefault: ['Hebrew'] };

async function renderCheckUp(replies: AddonReplies = {}) {
  const requests = stubAddon(replies);
  render(AnkiCheckUp);
  await screen.findByRole('region', { name: 'Anki setup' });
  return requests;
}

function sectionText() {
  return screen.getByRole('region').textContent?.replace(/\s+/g, ' ');
}

describe('AnkiCheckUp', () => {
  test('turns on FSRS, and says it is on once Anki has it', async () => {
    const { reply, send } = heldReply<CheckUp>();
    const requests = await renderCheckUp({ checkUp: () => fsrsIsOff, fix: reply });
    expect(screen.getByText("Anki isn't fully set up for your cards.")).toBeTruthy();
    const button = screen.getByRole('button', { name: 'Turn on FSRS' }) as HTMLButtonElement;
    await fireEvent.click(button);
    expect(button.disabled).toBe(true);
    expect(screen.queryByText('✓ FSRS is on.')).toBeNull();
    send(nothingToFix);
    expect(await screen.findByText('✓ FSRS is on.')).toBeTruthy();
    expect(screen.queryByText("Anki isn't fully set up for your cards.")).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(requests.slice(1)).toEqual([
      { method: 'POST', path: '/api/anki/check-up', body: { fix: 'fsrs' } },
    ]);
  });

  test('gives a deck our options, and leaves the other problem', async () => {
    const requests = await renderCheckUp({
      checkUp: () => ({ ...hebrewOnDefault, fsrsIsOff: true }),
      fix: () => fsrsIsOff,
    });
    expect(
      screen.getByRole('heading', {
        name: 'You may see several cards of one word on the same day.',
      }),
    ).toBeTruthy();
    expect(sectionText()).toContain("Your “Hebrew” deck has Anki's “Default” options");
    await fireEvent.click(screen.getByRole('button', { name: "Use the card helper's options" }));
    expect(await screen.findByText("✓ The card helper's options are on.")).toBeTruthy();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Turn on FSRS',
    ]);
    expect(requests.at(-1)?.body).toEqual({ fix: 'deckOptions' });
  });

  test('names both decks', async () => {
    await renderCheckUp({
      checkUp: () => ({ ...nothingToFix, decksOnDefault: ['Hebrew', 'Writing'] }),
    });
    expect(sectionText()).toContain("Your “Hebrew” and “Writing” decks have Anki's “Default”");
  });

  test.each([
    { words: 1, detail: 'Anki files that word under' },
    { words: 2, detail: 'Anki files those words under' },
  ])('counts words that are apart: $words', async ({ words, detail }) => {
    await renderCheckUp({
      checkUp: () => ({ ...nothingToFix, wordsApart: [{ noteType: 'Hebrew+', words }] }),
    });
    expect(
      screen.getByRole('heading', {
        name: `The card helper can't find or edit ${words} of your words.`,
      }),
    ).toBeTruthy();
    expect(sectionText()).toContain(`${detail} “Hebrew+” instead of “Hebrew”.`);
    expect(screen.getByRole('link', { name: 'See how to fix your words' })).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('keeps the problem when the fix fails, and says so', async () => {
    await renderCheckUp({
      checkUp: () => fsrsIsOff,
      fix: () => Response.json({ details: 'OSError' }, { status: 500 }),
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Turn on FSRS' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /^The card helper couldn't turn on FSRS\. /,
    );
    const button = screen.getByRole('button', { name: 'Turn on FSRS' }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
  });

  test('says when Anki cannot be checked', async () => {
    stubAddon({ checkUp: () => Response.json({ details: 'OSError' }, { status: 500 }) });
    render(AnkiCheckUp);
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /^The card helper couldn't check how Anki is set up\. /,
    );
  });

  test.each([
    { when: 'nothing needs fixing', answer: nothingToFix },
    { when: "the learner hasn't added a word", answer: null },
  ])('shows nothing when $when', async ({ answer }) => {
    const requests = stubAddon({ checkUp: () => answer });
    const { container } = render(AnkiCheckUp);
    await waitFor(() => expect(requests).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve));
    expect(container.textContent).toBe('');
  });
});
