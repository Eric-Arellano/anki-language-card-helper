// Asks through the SDK, with only the add-on faked. Each question is held to the request in
// `tests/contract/`, since the add-on's pass-through refuses any that asks for more.
import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import type { MeaningsRequest, SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { localIndex } from '@anki-hebrew/dictionary/testing/local-index.ts';
import contract from '@anki-hebrew/tests/contract/claude-pass-through.json' with { type: 'json' };
import checkKelevPlanted from '@anki-hebrew/tests/fixtures/claude/check-kelev-planted.json' with {
  type: 'json',
};
import meaningsLishmor from '@anki-hebrew/tests/fixtures/claude/meanings-lishmor.json' with {
  type: 'json',
};
import suggestSefer from '@anki-hebrew/tests/fixtures/claude/suggest-sefer.json' with {
  type: 'json',
};
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { AddonError } from '#lib/api/http.ts';
import { stubPycmd } from '#lib/api/testing/stub-pycmd.ts';
import { APP_BUG_MESSAGE } from '#lib/problem.ts';
import { afterFailure, askForMeanings, askForNoteCheck, askForSuggestions } from './ask.ts';

const PAGE_ORIGIN = 'http://127.0.0.1:5173';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

const sefer: SuggestRequest = {
  word: 'ספר',
  pointed: 'סֵפֶר',
  partOfSpeech: 'noun',
  meanings: [{ english: 'book' }],
  forms: [{ label: 'plural', form: 'סְפָרִים' }],
  examples: [],
};

// With the Notes that `check-kelev-planted.json`'s request planted, which Claude faulted.
const kelevWithPlantedNotes = {
  partOfSpeech: 'noun',
  fields: { ...fromAnkiFields(realNote('כלב')), comments: 'כלב is feminine in spoken Hebrew.' },
} as const;

const lishmor: MeaningsRequest = {
  partOfSpeech: 'verb',
  word: 'לשמור',
  pointed: 'לִשְׁמֹר',
  meanings: [{ english: 'to keep, guard' }],
  dictionaryDefinitions: [],
  dictionaryPrepositions: [],
};

/** The add-on, with `reply` as what Claude answers, and the requests and prompts Claude is sent. */
function stubAddon(reply: unknown) {
  const promptsSent: string[] = [];
  const requestsSent: { headers: Headers; body: Record<string, unknown> }[] = [];
  vi.stubGlobal('location', { origin: PAGE_ORIGIN });
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url === '/api/dictionary/entries') {
      return Response.json(await localIndex(index)(JSON.parse(String(init.body))));
    }
    if (url === `${PAGE_ORIGIN}/api/claude/v1/messages`) {
      // As a real `fetch` would, so an abandoned request is never sent.
      init.signal?.throwIfAborted();
      const body = JSON.parse(String(init.body));
      promptsSent.push(body.messages[0].content);
      requestsSent.push({ headers: new Headers(init.headers), body });
      return Response.json(reply);
    }
    throw new Error(`the page asked for ${url}`);
  });
  return { promptsSent, requestsSent };
}

describe('each question to Claude', () => {
  // Each with the English that its answer starts with, or the field.
  test.each<[string, unknown, () => Promise<unknown>, string]>([
    [
      'suggestions',
      suggestSefer,
      async () => (await askForSuggestions(sefer)).examples?.[0]?.english,
      "I'm reading an interesting book",
    ],
    [
      'meanings',
      meaningsLishmor,
      async () => (await askForMeanings(lishmor)).meanings[0]?.english,
      'to keep, guard',
    ],
    [
      'a check',
      checkKelevPlanted,
      async () => (await askForNoteCheck(kelevWithPlantedNotes)).findings[0]?.field,
      'comments',
    ],
  ])('asks for %s with the request the pass-through forwards', async (_, reply, ask, answer) => {
    const { requestsSent } = stubAddon(reply);
    expect(await ask()).toBe(answer);
    expect(requestsSent).toHaveLength(1);
    const [sent] = requestsSent;
    const { headers, body } = contract.request;
    for (const name of ['content-type', 'anthropic-version', 'anthropic-beta'] as const) {
      expect(sent?.headers.get(name)).toBe(headers[name]);
    }
    // Only the text and the schema differ from one question to the next.
    expect(sent?.body).toEqual({
      ...body,
      output_config: {
        ...body.output_config,
        format: { ...body.output_config.format, schema: expect.any(Object) },
      },
      system: expect.any(String),
      messages: [{ role: 'user', content: expect.any(String) }],
    });
  });
});

describe('inside Anki', () => {
  test('asks over its bridge, and not the network', async () => {
    stubAddon(suggestSefer);
    vi.stubGlobal('fetch', vi.fn());
    const pycmd = stubPycmd(() => ({ status: 200, headers: {}, body: suggestSefer }));
    await askForSuggestions(sefer);
    expect(JSON.parse(pycmd.mock.calls[0]?.[0] ?? '').path).toBe('/api/claude/v1/messages');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('askForNoteCheck', () => {
  test.each([
    ['leaves out a reading hint that the app drafted', 'a noun, not “barber” or “border”', false],
    ['sends one that the learner wrote', 'קראתי ספר', true],
  ])('%s', async (_, readingHint, isSent) => {
    const { promptsSent } = stubAddon(checkKelevPlanted);
    const { word, pointed: wordPointed, partOfSpeech } = sefer;
    await askForNoteCheck({
      partOfSpeech,
      fields: { word, wordPointed, meanings: 'book', readingHint },
    });
    expect(promptsSent[0]?.includes(`Reading hint: ${readingHint}`)).toBe(isSent);
  });

  test.each([
    ['its niqqud', { wordPointed: 'סֵפֶר', meanings: 'novel' }],
    ['its meaning, without niqqud', { wordPointed: '', meanings: 'book' }],
  ])('sends the other words spelled the same, telling the word by %s', async (_, fields) => {
    const { promptsSent } = stubAddon(checkKelevPlanted);
    const { word, partOfSpeech } = sefer;
    await askForNoteCheck({ partOfSpeech, fields: { word, ...fields } });
    expect(promptsSent[0]?.split('Without niqqud, its spelling could also be:')[1]).toBe(
      '\n- סַפָּר (noun): barber\n- סָפַר (verb): to count\n- סְפָר (noun): border, frontier',
    );
  });

  describe('when abandoned during the lookup', () => {
    test('never asks Claude', async () => {
      const { promptsSent } = stubAddon(checkKelevPlanted);
      const controller = new AbortController();
      const check = askForNoteCheck(kelevWithPlantedNotes, controller.signal);
      controller.abort();
      await expect(check).rejects.toThrow('Request was aborted.');
      expect(promptsSent).toEqual([]);
    });
  });
});

describe('afterFailure', () => {
  test('gives the details a route refused with', () => {
    const refusal = new AddonError({ details: 'No index.' }, 503);
    expect(afterFailure(refusal).failed).toEqual({
      kind: 'failed',
      message: APP_BUG_MESSAGE,
      details: 'AddonError: No index.',
    });
  });
});
