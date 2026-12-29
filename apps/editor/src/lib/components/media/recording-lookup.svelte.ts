// What Downloads has for a spelling: when to look, when a download attaches itself, and when the
// learner chooses.

import type { Attachment } from '@anki-hebrew/card/attachments.ts';
import { recordingCaution } from '@anki-hebrew/card/checks/recording.ts';
import type { ForvoDownload } from '@anki-hebrew/card/forvo-filename.ts';
import { untrack } from 'svelte';
import { fetchReadings } from '#lib/api/dictionary.ts';
import { fetchForvoDownload, fetchForvoDownloads } from '#lib/api/forvo.ts';
import { audioAttachment } from '#lib/media/attach.ts';
import { describeError, type Problem } from '#lib/problem.ts';
import { afterTypingPauses } from '#lib/typing-pause.ts';

/** Several downloads to choose from, or why there is none. */
export type Pickup =
  | { kind: 'choices'; downloads: ForvoDownload[] }
  | { kind: 'unreadable'; message: string }
  | { kind: 'failed'; problem: Problem };

type Readings = { spelling: string; pointed: string[] };

/** Looks whenever `spelling` changes, and drops what was found for another spelling. */
export function createRecordingLookup({
  spelling,
  pointed,
  audio,
  setAudio,
}: {
  spelling: () => string;
  // The same form with niqqud, which says which of the spelling's readings a recording should say.
  pointed: () => string;
  audio: () => Attachment | undefined;
  setAudio: (audio: Attachment | undefined) => void;
}) {
  let pickup: Pickup | undefined = $state.raw();
  // Each way the spelling is read aloud: a recording may say any of them.
  let readings: Readings | undefined = $state.raw();
  // The spelling whose found recording the learner removed. Its downloads become choices rather than
  // attaching themselves again.
  let declinedFor: string | undefined;
  // The niqqud when the learner picked the attached recording from the choices, which already said
  // what to listen for. Other niqqud since then is worth another check.
  let pickedFor: string | undefined = $state.raw();

  const currentSpelling = $derived(spelling().trim());
  const caution = $derived.by(() => {
    if (readings?.spelling !== currentSpelling) return undefined;
    // A stored recording was checked when it was attached.
    if (audio()?.kind === 'stored') return undefined;
    if (audio() !== undefined && pickedFor === pointed()) return undefined;
    return recordingCaution(readings.pointed, pointed());
  });

  $effect(() => {
    const current = currentSpelling;
    untrack(() => {
      const foundFor = spellingFoundFor(audio());
      if (foundFor !== undefined && foundFor !== current) setAudio(undefined);
      // Attaching one now would mark it as found for the new spelling. A message about Downloads
      // stays, so it doesn't flicker as the learner types.
      if (pickup?.kind === 'choices') pickup = undefined;
      lookUp();
    });
  });

  async function lookUp(): Promise<void> {
    const lookingFor = currentSpelling;
    if (audio()?.kind === 'stored' || lookingFor === '') {
      pickup = undefined;
      return;
    }
    try {
      const found = await afterTypingPauses(
        lookingFor,
        () => currentSpelling,
        () =>
          Promise.all([
            audio() === undefined ? fetchForvoDownloads(lookingFor) : undefined,
            readingsOf(lookingFor),
          ]),
      );
      if (found === undefined || lookingFor !== currentSpelling) return;
      const [listing, pointedReadings] = found;
      readings = { spelling: lookingFor, pointed: pointedReadings };
      if (listing === undefined || audio() !== undefined) return;
      if (listing.kind === 'unreadable') {
        pickup = listing;
        return;
      }
      await attachOrOffer(listing.downloads, readings);
    } catch (error) {
      if (stillLacks(lookingFor)) pickup = { kind: 'failed', problem: describeError(error) };
    }
  }

  // One download attaches itself, and several are choices, per Never guess. So is one download for a
  // spelling with several readings.
  async function attachOrOffer(
    downloads: ForvoDownload[],
    { spelling: lookedFor, pointed: pointedReadings }: Readings,
  ) {
    const [only, ...others] = downloads;
    if (only === undefined) {
      pickup = undefined;
    } else if (others.length === 0 && pointedReadings.length < 2 && declinedFor !== lookedFor) {
      await attachDownload(only, lookedFor);
    } else {
      pickup = { kind: 'choices', downloads };
    }
  }

  // Asked of each answer, since a slow one can come after the learner typed another spelling or
  // attached a recording of their own.
  function stillLacks(lookedFor: string): boolean {
    return audio() === undefined && lookedFor === currentSpelling;
  }

  // Looking again on each focus only needs the folder, since a spelling's readings don't change.
  async function readingsOf(lookingFor: string): Promise<string[]> {
    return readings?.spelling === lookingFor ? readings.pointed : fetchReadings(lookingFor);
  }

  async function attachDownload(download: ForvoDownload, forSpelling: string) {
    try {
      const file = await fetchForvoDownload(download);
      if (!stillLacks(forSpelling)) return;
      const attachment = audioAttachment(file);
      setAudio(attachment && { ...attachment, foundFor: forSpelling });
      pickup = undefined;
    } catch (error) {
      if (stillLacks(forSpelling)) pickup = { kind: 'failed', problem: describeError(error) };
    }
  }

  return {
    /** What Downloads holds for the spelling. Current only while there is no recording. */
    get pickup(): Pickup | undefined {
      return pickup;
    },

    /** What to listen for in the attached recording, or in the choices while there is none. */
    get caution() {
      return caution;
    },

    /**
     * Finds the spelling's readings and, while there is no recording, its downloads. For when the
     * window regains focus too, since the learner downloads from Forvo in another tab.
     */
    lookUp,

    /** Attaches one of the choices. */
    async pick(download: ForvoDownload): Promise<void> {
      pickedFor = pointed();
      await attachDownload(download, currentSpelling);
    },

    /** Attaches a recording that the learner brought. */
    attachOwn(attachment: Attachment): void {
      pickedFor = undefined;
      pickup = undefined;
      setAudio(attachment);
    },

    /** Takes the recording away. One that was found becomes a choice. */
    remove(): void {
      declinedFor = spellingFoundFor(audio()) ?? declinedFor;
      setAudio(undefined);
      lookUp();
    },
  };
}

function spellingFoundFor(audio: Attachment | undefined): string | undefined {
  return audio?.kind === 'new' ? audio.foundFor : undefined;
}
