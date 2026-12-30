// @vitest-environment jsdom

import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import type { KeyCheck, KeyNotSaved, SaveKeyResult } from '#lib/api/claude.ts';
// Before the component, since `stub-addon.ts` mocks modules.
import { heldReply, stubAddon } from '../testing/stub-addon.ts';
import ClaudeSettings from './ClaudeSettings.svelte';

type Replies = Parameters<typeof stubAddon>[0];

function renderSettings(access: ClaudeAccess, replies: Replies = {}) {
  const requests = stubAddon(replies);
  // As the page does, so what changes here is what Settings then shows.
  const onchange = vi.fn((changed: ClaudeAccess) => rerender({ access: changed }));
  const { rerender, unmount } = render(ClaudeSettings, { access, onchange });
  return { requests, onchange, unmount };
}

function keyInput() {
  return screen.getByLabelText(/^(Claude|New) key$/) as HTMLInputElement;
}

function saveButton() {
  return screen.getByRole('button', { name: 'Save key' }) as HTMLButtonElement;
}

async function openReplaceForm() {
  await fireEvent.click(screen.getByRole('button', { name: 'Replace key' }));
}

async function pasteAndSave(key: string) {
  await fireEvent.input(keyInput(), { target: { value: key } });
  await fireEvent.click(saveButton());
}

describe('ClaudeSettings', () => {
  describe('without a key', () => {
    test('says how to get one, and asks Anthropic nothing', () => {
      const { requests } = renderSettings({ kind: 'noKey' });
      expect(screen.getByRole('link', { name: 'See how to get a key' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Remove key' })).toBeNull();
      expect(saveButton().disabled).toBe(true);
      expect(requests).toEqual([]);
    });

    test('saves the one pasted, turns Claude on, and closes the form', async () => {
      const { requests, onchange } = renderSettings({ kind: 'noKey' });
      await pasteAndSave('sk-ant-new');
      expect(await screen.findByText('✓ Your key worked, so Claude is on.')).toBeTruthy();
      expect(requests).toEqual([
        { method: 'POST', path: '/api/claude/key', body: { key: 'sk-ant-new' } },
      ]);
      expect(onchange.mock.calls).toEqual([[{ kind: 'ready' }]]);
      expect(screen.queryByLabelText('New key')).toBeNull();
      expect(screen.queryByText(/delete your old key/)).toBeNull();
    });

    test('turns Claude on even once Settings has closed', async () => {
      const { reply, send } = heldReply<SaveKeyResult>();
      const { onchange, unmount } = renderSettings({ kind: 'noKey' }, { saveKey: reply });
      await pasteAndSave('sk-ant-new');
      expect(screen.getByText('Checking the key you pasted…')).toBeTruthy();
      expect(saveButton().disabled).toBe(true);
      unmount();
      send({ kind: 'saved', replacedAnother: false });
      await waitFor(() => expect(onchange.mock.calls).toEqual([[{ kind: 'ready' }]]));
    });
  });

  describe('with a saved key', () => {
    test.each<[KeyCheck, string, ClaudeAccess[]]>([
      ['accepted', '✓ Your key works.', []],
      ['refused', "Your key doesn't work anymore.", [{ kind: 'keyRefused' }]],
      [
        'unreachable',
        "Your key is saved, but Anthropic didn't answer when Anki checked the key. Make sure you're online.",
        [],
      ],
      ['unclear', "Your key is saved, but Anthropic couldn't check the key just now.", []],
    ])('that is %s says so', async (result, status, changes) => {
      const { onchange } = renderSettings({ kind: 'ready' }, { checkKey: () => result });
      expect(screen.getByRole('status').textContent).toBe('Checking your key…');
      await waitFor(() => expect(screen.getByRole('status').textContent).toBe(status));
      expect(onchange.mock.calls).toEqual(changes.map((change) => [change]));
    });

    test('that works keeps the form for another behind a button', async () => {
      renderSettings({ kind: 'ready' }, { saveKey: () => ({ kind: 'notAKey' }) });
      await screen.findByText('✓ Your key works.');
      expect(screen.queryByLabelText('New key')).toBeNull();

      await openReplaceForm();
      expect(document.activeElement).toBe(keyInput());
      await pasteAndSave('sk-ant-mistyped');
      await screen.findByText(/What you pasted isn't a key/);

      await fireEvent.click(screen.getByRole('button', { name: 'Replace key' }));
      expect(screen.queryByLabelText('New key')).toBeNull();
      expect(screen.queryByText(/What you pasted isn't a key/)).toBeNull();

      await openReplaceForm();
      expect(keyInput().value).toBe('');
    });

    test('that Anthropic refused shows the form for another', async () => {
      renderSettings({ kind: 'ready' }, { checkKey: () => 'refused' });
      expect(await screen.findByLabelText('New key')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Replace key' })).toBeNull();
    });

    test('that works again turns Claude back on', async () => {
      const { onchange } = renderSettings({ kind: 'keyRefused' });
      await waitFor(() => expect(onchange.mock.calls).toEqual([[{ kind: 'ready' }]]));
    });

    test('that works leaves a spend limit as it is', async () => {
      const { onchange } = renderSettings({ kind: 'spendLimit', limit: 'own' });
      expect(await screen.findByText('✓ Your key works.')).toBeTruthy();
      expect(onchange).not.toHaveBeenCalled();
    });

    test('that is gone from the add-on turns Claude off', async () => {
      renderSettings({ kind: 'ready' }, { checkKey: () => null });
      expect(await screen.findByRole('link', { name: 'See how to get a key' })).toBeTruthy();
    });

    test('says when the card helper fails to check it', async () => {
      renderSettings(
        { kind: 'ready' },
        { checkKey: () => Response.json({ details: 'OSError' }, { status: 500 }) },
      );
      expect((await screen.findByRole('alert')).textContent).toContain(
        "The card helper couldn't check your key.",
      );
      expect(screen.getByRole('status').textContent).toBe('Your key is saved.');
    });

    test('keeps saying another is being saved when the check fails meanwhile', async () => {
      const check = heldReply<Response>();
      const save = heldReply<SaveKeyResult>();
      renderSettings(
        { kind: 'ready' },
        { checkKey: () => check.reply(undefined), saveKey: save.reply },
      );
      await openReplaceForm();
      await pasteAndSave('sk-ant-another');
      check.send(Response.json({ details: 'OSError' }, { status: 500 }));
      await waitFor(() =>
        expect(screen.getByRole('status').textContent).toBe('Your key is saved.'),
      );
      expect(screen.getByText('Checking the key you pasted…')).toBeTruthy();
      expect(
        ['Save key', 'Replace key', 'Remove key'].map(
          (name) => (screen.getByRole('button', { name }) as HTMLButtonElement).disabled,
        ),
      ).toEqual([true, true, true]);
    });

    test('says the old one can go once another replaces it', async () => {
      renderSettings(
        { kind: 'ready' },
        { saveKey: () => ({ kind: 'saved', replacedAnother: true }) },
      );
      await openReplaceForm();
      await pasteAndSave('sk-ant-another');
      expect(await screen.findByText(/You can now delete your old key/)).toBeTruthy();
      expect(screen.queryByLabelText('New key')).toBeNull();
    });

    test.each<[KeyNotSaved, string]>([
      ['notAKey', "What you pasted isn't a key."],
      ['refused', "Anthropic didn't accept the key you pasted."],
      ['unreachable', "Anthropic didn't answer, so Anki couldn't check the key you pasted."],
      ['unclear', "Anthropic couldn't check the key you pasted."],
    ])('keeps it when the one pasted is %s', async (kind, message) => {
      const { onchange } = renderSettings({ kind: 'ready' }, { saveKey: () => ({ kind }) });
      await openReplaceForm();
      await pasteAndSave('sk-ant-mistyped');
      expect(await screen.findByText(message, { exact: false })).toBeTruthy();
      expect(keyInput().value).toBe('sk-ant-mistyped');
      expect(saveButton().disabled).toBe(false);
      expect(onchange).not.toHaveBeenCalled();
    });

    test.each<[string, KeyCheck | Response]>([
      ['says it was refused', 'refused'],
      ['fails', Response.json({ details: 'OSError' }, { status: 500 })],
    ])('removes it, though its check then %s', async (_, checked) => {
      const { reply, send } = heldReply<KeyCheck | Response>();
      const { requests, onchange } = renderSettings(
        { kind: 'ready' },
        { checkKey: () => reply(undefined) },
      );
      await fireEvent.click(screen.getByRole('button', { name: 'Remove key' }));
      expect(await screen.findByText(/^Claude is off\. If you won't use your key/)).toBeTruthy();
      send(checked);
      await new Promise((resolve) => setTimeout(resolve));
      expect(screen.queryByRole('alert')).toBeNull();
      expect(onchange.mock.calls).toEqual([[{ kind: 'noKey' }]]);
      expect(requests.at(-1)).toEqual({
        method: 'DELETE',
        path: '/api/claude/key',
        body: undefined,
      });
    });

    test('says when the card helper fails to save another', async () => {
      const { onchange } = renderSettings(
        { kind: 'ready' },
        { saveKey: () => Response.json({ details: 'OSError' }, { status: 500 }) },
      );
      await openReplaceForm();
      await pasteAndSave('sk-ant-another');
      expect((await screen.findByRole('alert')).textContent).toContain(
        "The card helper couldn't save your key.",
      );
      expect(onchange).not.toHaveBeenCalled();
    });

    test('says when the card helper fails to remove it, and leaves Claude on', async () => {
      const { onchange } = renderSettings(
        { kind: 'ready' },
        { removeKey: () => Response.json({ details: 'OSError' }, { status: 500 }) },
      );
      await fireEvent.click(screen.getByRole('button', { name: 'Remove key' }));
      expect((await screen.findByRole('alert')).textContent).toContain(
        "The card helper couldn't remove your key.",
      );
      expect(onchange).not.toHaveBeenCalled();
    });
  });
});
