import { createAnkiReadClient } from '@anki-hebrew/anki/client.ts';
import { postJsonForReply } from '#lib/api/http.ts';

/** Anki's read actions, by name, answered by the add-on. */
export const readOnlyAnki = createAnkiReadClient((action, params) =>
  postJsonForReply('/api/anki/read', { action, params }),
);
