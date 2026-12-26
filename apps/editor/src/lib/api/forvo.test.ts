import { describe, expect, test, vi } from 'vitest';
import { fetchForvoDownloads } from './forvo.ts';

describe('fetchForvoDownloads', () => {
  test("picks the word's downloads out of every Forvo download", async () => {
    const filenames = [
      'pronunciation_he_דג (1).mp3',
      'pronunciation_he_דג.mp3',
      'pronunciation_he_דגל.mp3',
    ];
    vi.stubGlobal('fetch', async () => Response.json({ kind: 'listed', filenames }));
    expect(await fetchForvoDownloads('דג')).toEqual({
      kind: 'found',
      downloads: [
        { filename: 'pronunciation_he_דג (1).mp3', storeAs: 'pronunciation_he_דג.mp3' },
        { filename: 'pronunciation_he_דג.mp3', storeAs: 'pronunciation_he_דג.mp3' },
      ],
    });
  });

  test('shares one look at the folder until it is answered, then looks again', async () => {
    const answers: ((response: Response) => void)[] = [];
    vi.stubGlobal('fetch', () => new Promise<Response>((resolve) => answers.push(resolve)));
    const looks = Promise.all([fetchForvoDownloads('דג'), fetchForvoDownloads('דגל')]);
    expect(answers).toHaveLength(1);
    answers[0]?.(Response.json({ kind: 'listed', filenames: ['pronunciation_he_דגל.mp3'] }));
    expect((await looks).map((found) => found.kind === 'found' && found.downloads.length)).toEqual([
      0, 1,
    ]);

    const nextLook = fetchForvoDownloads('דג');
    expect(answers).toHaveLength(2);
    answers[1]?.(Response.json({ kind: 'listed', filenames: [] }));
    await nextLook;
  });

  test('looks again after a look that failed', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ details: 'Oops' }, { status: 500 }));
    await expect(fetchForvoDownloads('דג')).rejects.toThrow('Oops');
    vi.stubGlobal('fetch', async () => Response.json({ kind: 'listed', filenames: [] }));
    expect(await fetchForvoDownloads('דג')).toEqual({ kind: 'found', downloads: [] });
  });

  test('says why Downloads could not be read', async () => {
    const unreadable = { kind: 'unreadable', message: 'No access.' };
    vi.stubGlobal('fetch', async () => Response.json(unreadable));
    expect(await fetchForvoDownloads('דג')).toEqual(unreadable);
  });
});
