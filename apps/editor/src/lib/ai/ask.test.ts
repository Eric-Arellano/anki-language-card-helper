// Asks through the SDK, with only the add-on faked. Each question is held to the request in
// `tests/contract/`, since the add-on's pass-through refuses any that asks for more.
import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import type { MeaningsRequest, SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import { AiError, ClaudeOffError } from '@anki-hebrew/claude/client.ts';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { localIndex } from '@anki-hebrew/dictionary/testing/local-index.ts';
import contract from '@anki-hebrew/tests/contract/claude-pass-through.json' with { type: 'json' };
import checkKelevPlanted from '@anki-hebrew/tests/fixtures/claude/check-kelev-planted.json' with {
  type: 'json',
};
import meaningsLishmor from '@anki-hebrew/tests/fixtures/claude/meanings-lishmor.json' with {
  type: 'json',
};
import spendLimitReached from '@anki-hebrew/tests/fixtures/claude/spend-limit-reached.json' with {
  type: 'json',
};
import suggestSefer from '@anki-hebrew/tests/fixtures/claude/suggest-sefer.json' with {
  type: 'json',
};
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { AddonError } from '#lib/api/http.ts';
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
function stubAddon(reply: unknown, status = 200) {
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
      return Response.json(reply, { status });
    }
    throw new Error(`the page asked for ${url}`);
  });
  return { promptsSent, requestsSent };
}

describe('each question to Claude', () => {
  test.each<[string, unknown, () => Promise<unknown>]>([
    ['suggestions', suggestSefer, () => askForSuggestions(sefer)],
    ['meanings', meaningsLishmor, () => askForMeanings(lishmor)],
    ['a check', checkKelevPlanted, () => askForNoteCheck(kelevWithPlantedNotes)],
  ])('asks for %s with the request the pass-through forwards', async (_, reply, ask) => {
    const { requestsSent } = stubAddon(reply);
    await ask();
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

describe('askForSuggestions', () => {
  test('answers with Claude’s suggestions, asking with the homographs', async () => {
    const { promptsSent } = stubAddon(suggestSefer);
    expect(await askForSuggestions(sefer)).toEqual({
      examples: [
        { hebrew: 'אני קורא ספר מעניין', english: "I'm reading an interesting book" },
        { hebrew: 'ספר בישול', english: 'cookbook' },
        { hebrew: 'הספרים על המדף', english: 'the books are on the shelf' },
      ],
      readingHint: 'קראתי ספר',
    });
    expect(promptsSent).toEqual([
      expect.stringContaining(
        'Forms:\n- plural: סְפָרִים\nWithout niqqud, its spelling could also be:\n' +
          '- סַפָּר (noun): barber',
      ),
    ]);
  });

  describe('without the dictionary', () => {
    test('asks without the homographs', async () => {
      const { promptsSent } = stubAddon(suggestSefer);
      const addonFetch = fetch;
      vi.stubGlobal('fetch', async (url: string, init: RequestInit) =>
        url === '/api/dictionary/entries'
          ? Response.json({ details: 'No index.' }, { status: 503 })
          : addonFetch(url, init),
      );
      await askForSuggestions(sefer);
      expect(promptsSent).toEqual([expect.not.stringContaining('Without niqqud')]);
    });
  });

  describe('when the dictionary lookup fails', () => {
    test('fails with why, without asking Claude', async () => {
      const claudeFetch = vi.fn();
      vi.stubGlobal('location', { origin: PAGE_ORIGIN });
      vi.stubGlobal('fetch', async (url: string) =>
        url === '/api/dictionary/entries'
          ? Response.json({ details: 'Oops.' }, { status: 500 })
          : claudeFetch(url),
      );
      await expect(askForSuggestions(sefer)).rejects.toThrow(
        new AddonError({ details: '/api/dictionary/entries answered 500: Oops.' }, 500),
      );
      expect(claudeFetch).not.toHaveBeenCalled();
    });
  });

  describe('when the account reached its spend limit', () => {
    test('fails as a spend limit', async () => {
      stubAddon(spendLimitReached, 400);
      await expect(askForSuggestions(sefer)).rejects.toEqual(
        new ClaudeOffError({ kind: 'spendLimit', limit: 'own' }),
      );
    });
  });
});

describe('askForMeanings', () => {
  test('answers with Claude’s meanings', async () => {
    const { promptsSent } = stubAddon(meaningsLishmor);
    const { meanings } = await askForMeanings(lishmor);
    expect(meanings.map(({ english, preposition }) => [english, preposition])).toEqual([
      ['to keep, guard', 'את'],
      ['to look after, protect, guard', 'על'],
      ['to save, keep (for someone)', 'ל'],
    ]);
    expect(promptsSent).toHaveLength(1);
  });
});

describe('askForNoteCheck', () => {
  test('answers with findings, sending none of the note’s media', async () => {
    const { promptsSent } = stubAddon(checkKelevPlanted);
    const { findings } = await askForNoteCheck(kelevWithPlantedNotes);
    expect(findings.map(({ field }) => field)).toEqual(['comments']);
    expect(promptsSent).toEqual([expect.stringContaining('Variant 1 prompt: female dog\n')]);
    expect(promptsSent[0]).not.toMatch(/\.jpg|\.mp3|sound:|<img/);
  });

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
  test('gives the message, with access unchanged', () => {
    expect(afterFailure(new AiError('Claude declined to answer.'))).toEqual({
      failed: { kind: 'failed', message: 'Claude declined to answer.' },
      access: undefined,
    });
  });

  test('gives the details a route refused with', () => {
    const refusal = new AddonError({ details: 'No index.' }, 503);
    expect(afterFailure(refusal).failed).toEqual({
      kind: 'failed',
      message: APP_BUG_MESSAGE,
      details: 'AddonError: No index.',
    });
  });

  test('turns access off once a spend limit is reached', () => {
    expect(afterFailure(new ClaudeOffError({ kind: 'spendLimit', limit: 'tier' })).access).toEqual({
      kind: 'spendLimit',
      limit: 'tier',
    });
  });
});
