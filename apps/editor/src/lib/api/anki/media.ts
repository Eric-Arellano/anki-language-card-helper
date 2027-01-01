import { toBase64 } from '#lib/api/base64.ts';
import { postJsonForReply } from '#lib/api/http.ts';

/** Stores a file in Anki's media folder, and answers with the name Anki used, not the one asked. */
export async function storeMedia(filename: string, blob: Blob): Promise<string> {
  const stored = await postJsonForReply<{ filename: string }>('/api/anki/media', {
    filename,
    data: await toBase64(blob),
  });
  return stored.filename;
}
