import { vi } from 'vitest';
import type { AnkiGlobals, BridgeReply } from '../bridge.ts';

type Message = {
  id: string;
  method: string;
  path: string;
  headers: Record<string, string>;
  body: string;
};

/** Hands the page an answer, as the add-on does. */
export function replyToPage(id: string, reply: BridgeReply): void {
  (globalThis as AnkiGlobals).receiveAnkiReply?.(id, reply);
}

/** The add-on's window, answering each message at once unless `answer` has nothing for it yet. */
export function stubPycmd(answer: (message: Message) => BridgeReply | undefined) {
  const pycmd = vi.fn((json: string) => {
    const message: Message = JSON.parse(json);
    const reply = answer(message);
    if (reply !== undefined) replyToPage(message.id, reply);
  });
  vi.stubGlobal('qt', {});
  vi.stubGlobal('pycmd', pycmd);
  return pycmd;
}
