// A card's images and recordings, as the editor holds them before and after Anki stores them.

/** A file ready for Anki, under the name it asks for. */
export type NewAttachment = {
  kind: 'new';
  filename: string;
  blob: Blob;
  // The spelling a recording was found in Downloads for. It is that spelling's recording, so another
  // spelling drops it. It is found again the same way, so that loses nothing the learner did.
  foundFor?: string;
};

/** A file already in Anki's media folder, under the name Anki stored it as. */
export type StoredAttachment = { kind: 'stored'; filename: string };

export type Attachment = NewAttachment | StoredAttachment;

export type RecordedForm = 'word' | 'verbPast';
