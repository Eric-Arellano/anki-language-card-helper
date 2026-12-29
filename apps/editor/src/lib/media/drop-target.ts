// Which box a paste or a drop is for.

import type { RecordedForm } from '@anki-hebrew/card/attachments.ts';

/**
 * Whether the browser would leave the page to open what is dragged, if nothing takes the drop. A word
 * or link dragged onto a text field lands in the field instead.
 */
export function wouldLeavePage({ dataTransfer, target }: DragEvent): boolean {
  const types = dataTransfer?.types ?? [];
  return types.includes('Files') || (types.includes('text/uri-list') && !isTextField(target));
}

/**
 * Which boxes the files being dragged are for. Before the drop, a browser gives at most their types and
 * never their names, so files of no known type count as images.
 */
export function draggedKinds({ dataTransfer }: DragEvent): { audio: boolean; images: boolean } {
  const types = [...(dataTransfer?.items ?? [])]
    .filter((item) => item.kind === 'file')
    .map((item) => item.type);
  const audio = types.filter((type) => type.startsWith('audio/'));
  return { audio: audio.length > 0, images: types.length === 0 || audio.length < types.length };
}

function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

/**
 * The field whose images take a paste or drop at `element`: the `data-image-field` of the block
 * holding it, or `undefined` outside every such block, where the word's `Images` takes it.
 */
export function imageFieldAt(element: EventTarget | null): string | undefined {
  if (!(element instanceof Element)) return undefined;
  return element.closest<HTMLElement>('[data-image-field]')?.dataset.imageField;
}

/**
 * The recording a paste or drop at `element` goes to: the `data-recorded-form` of the box holding
 * it, or `undefined` outside every box.
 */
export function recordedFormAt(element: EventTarget | null): RecordedForm | undefined {
  if (!(element instanceof Element)) return undefined;
  const form = element.closest<HTMLElement>('[data-recorded-form]')?.dataset.recordedForm;
  return form === 'word' || form === 'verbPast' ? form : undefined;
}

/**
 * The box that takes a recording pasted or dropped outside every box: the only one, or else the
 * only one still empty. `undefined` when which recording it is would be a guess.
 */
export function boxForStrayRecording(
  boxes: readonly { form: RecordedForm; filled: boolean }[],
): RecordedForm | undefined {
  const [only, ...others] = boxes.length === 1 ? boxes : boxes.filter(({ filled }) => !filled);
  return only !== undefined && others.length === 0 ? only.form : undefined;
}
