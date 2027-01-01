// Before `CardEditor`, since `stub-addon.ts` mocks modules the editor imports. A bare import, since
// Biome would sort one with names below it. A test renders through `renderEditor` for the same reason.
import './stub-addon.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { DictionaryEntry } from '@anki-hebrew/dictionary/types.ts';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import type { ComponentProps } from 'svelte';
import { expect, vi } from 'vitest';
import type { LoadedNote } from '#lib/api/anki/notes.ts';
import CardEditor from '../CardEditor.svelte';
import { addRequests } from './requests-made.ts';
import { type AddonReplies, type AddonRequest, stubAddon } from './stub-addon.ts';

/** What the add-on answers for an editor that finds Anki set up. */
export type ConnectedReplies = Omit<AddonReplies, 'setup'>;

/** Renders the editor over whatever `stubAddon` was last told to answer. */
export function renderEditor(props: Partial<ComponentProps<typeof CardEditor>> = {}) {
  return render(CardEditor, {
    claude: { kind: 'ready' },
    cardTypesOffForNewWords: [],
    onclaudeoff: () => {},
    onclaudeon: () => {},
    onsettings: () => {},
    onnextcard: () => {},
    onopennote: () => {},
    ...props,
  });
}

export async function renderConnectedEditor(
  replies: ConnectedReplies = {},
  note?: LoadedNote,
  claude: ClaudeAccess = { kind: 'ready' },
) {
  const requests = stubAddon(replies);
  renderEditor({ openedNote: note, claude });
  return requests;
}

/** Without Claude, so a review shows as soon as it opens. */
export async function renderWithoutKey(note?: LoadedNote) {
  return renderConnectedEditor({ notes: note === undefined ? [] : [note] }, note, {
    kind: 'noKey',
  });
}

export function saveBar() {
  return within(screen.getByRole('region', { name: 'Save' }));
}

export function dictionarySection() {
  return within(screen.getByRole('region', { name: 'Dictionary' }));
}

export function audioWidget(name: 'Audio' | 'Infinitive audio' | 'Past audio' = 'Audio') {
  return within(screen.getByRole('group', { name }));
}

export function imagesWidget(name = 'Images') {
  return within(screen.getByRole('group', { name }));
}

export function meaningsList() {
  return within(screen.getByRole('group', { name: /^English meaning/ }));
}

/** Each meaning on the card, as its input holds it. */
export function englishMeanings(): string[] {
  return screen
    .queryAllByRole<HTMLInputElement>('textbox', { name: /^English meaning/ })
    .map((element) => element.value);
}

/** Each meaning offered but not on the card, as its words and any preposition. */
export function offeredMeanings(): string[] {
  return screen.queryAllByRole('button', { name: /^Add meaning: / }).map((button) => {
    const text = button.closest('li')?.querySelector('p')?.textContent ?? '';
    return text.replace(/\s+/g, ' ').trim();
  });
}

/** The button that puts an offered meaning on the card. */
export function addMeaningButton(english: string) {
  return screen.getByRole('button', { name: `Add meaning: ${english}` });
}

/** Takes the meaning that reads `english` off the card. */
export async function removeMeaning(english: string) {
  const label = rowLabel(english);
  await fireEvent.click(
    screen.getByRole('button', { name: new RegExp(`^(Remove|Clear) ${label}$`) }),
  );
}

function rowLabel(english: string): string {
  const index = englishMeanings().indexOf(english);
  if (index === -1) throw new Error(`No meaning on the card reads ${english}`);
  return index === 0 ? 'English meaning' : `English meaning ${index + 1}`;
}

/** Types a word, `entry`'s title unless `typed` says otherwise, and picks `entry` for it. */
export async function pickEntry(entry: DictionaryEntry, typed = entry.title) {
  await typeInto(wordInput(), typed);
  await fireEvent.click(
    await dictionarySection().findByRole('button', { name: new RegExp(entry.pointed ?? '') }),
  );
}

export const png = new File(['png'], 'image.png', { type: 'image/png' });

/** What a drag or drop carries when it holds nothing, to spread what it does hold over. */
export const emptyTransfer = { items: [], files: [], types: [] };

export async function dropFiles(files: File[], target: Element = document.body) {
  await fireEvent.drop(target, { dataTransfer: { ...emptyTransfer, types: ['Files'], files } });
}

export function input(label: string) {
  return screen.getByLabelText(label) as HTMLInputElement;
}

/** The word's own input, whose label changes once the word has a part of speech, except a verb's or adjective's. */
export function wordInput() {
  return screen.getByLabelText(
    /^(Word, in Hebrew or English|Hebrew word, without niqqud)$/,
  ) as HTMLInputElement;
}

// Examples is a fieldset of rows.
export function noteField(fieldName: string) {
  return screen.getByLabelText(fieldName, {
    selector: 'textarea, fieldset',
  }) as HTMLTextAreaElement;
}

/** Each row of Examples, as its inputs hold it, or none while they wait behind a button. */
export function exampleRows(): Example[] {
  function values(side: string) {
    return screen
      .queryAllByLabelText(new RegExp(`^Example \\d+ in ${side}$`))
      .map((element) => (element as HTMLInputElement).value);
  }
  const english = values('English');
  return values('Hebrew').map((hebrew, index) => ({ hebrew, english: english[index] ?? '' }));
}

/** Shows the first example, which waits behind a button until a word has one. */
export async function addExample() {
  await fireEvent.click(
    screen.getByRole('button', { name: /^\+ (Write your own|Add an example sentence)$/ }),
  );
}

/** Writes an example, showing the first if the word has none. */
export async function typeExample(row: number, { hebrew, english }: Example) {
  if (exampleRows().length === 0) await addExample();
  await typeInto(input(`Example ${row} in Hebrew`), hebrew);
  await typeInto(input(`Example ${row} in English`), english);
}

export async function typeInto(element: HTMLElement, value: string) {
  await fireEvent.input(element, { target: { value } });
}

/** Shows the grammar's fields, which wait behind a line once an entry is picked. */
export async function editGrammar() {
  await fireEvent.click(screen.getByRole('button', { name: 'Edit grammar' }));
}

export async function choosePartOfSpeech(label: string) {
  await fireEvent.click(screen.getByRole('radio', { name: label }));
}

function prepositionSelect(meaning: string): HTMLSelectElement {
  return screen.getByRole('combobox', { name: `Preposition for ${meaning}` }) as HTMLSelectElement;
}

/** Chooses a verb meaning's preposition by the label the select shows, or `Not sure` to clear it. */
export async function choosePreposition(meaning: string, label: string) {
  const select = prepositionSelect(meaning);
  const option = [...select.options].find((each) => each.textContent?.trim() === label);
  if (option === undefined) throw new Error(`No preposition labeled ${label}`);
  await fireEvent.change(select, { target: { value: option.value } });
}

/** The label of a verb meaning's chosen preposition, or `undefined` while none is. */
export function chosenPreposition(meaning: string): string | undefined {
  const select = prepositionSelect(meaning);
  return select.value === '' ? undefined : select.selectedOptions[0]?.textContent?.trim();
}

export async function chooseNoun(gender: string) {
  await choosePartOfSpeech('Noun');
  await fireEvent.click(screen.getByRole('radio', { name: gender }));
}

export async function fillInputs({
  word,
  wordPointed,
  gloss,
}: {
  word: string;
  wordPointed: string;
  gloss: string;
}) {
  await typeInto(wordInput(), word);
  await typeInto(input('English meaning'), gloss);
  await typeInto(input('Hebrew word, with niqqud'), wordPointed);
}

export async function fillVerb(binyan: string, root: string, past = '') {
  await choosePartOfSpeech('Verb');
  await fireEvent.change(screen.getByRole('combobox', { name: 'Binyan' }), {
    target: { value: binyan },
  });
  await typeInto(input('Root, like דבר or ד.ב.ר'), root);
  if (past !== '') await typeInto(input('Past for “he”, without niqqud'), past);
}

/** Waits until the save bar no longer waits to know whether the word needs a hint. */
export async function readingsLookedUp() {
  // By the title of its buttons, since the bar's text may still say how the last save went.
  await waitFor(() =>
    expect(screen.queryAllByTitle('Checking whether your word needs a hint.')).toEqual([]),
  );
}

export async function clickAdd(label: 'Check and add' | 'Add without check' = 'Check and add') {
  await readingsLookedUp();
  await fireEvent.click(screen.getByRole('button', { name: label }));
}

/** Clicks Check and add, then Add to deck, and answers with the body of the first add sent. */
export async function addToDeck(requests: AddonRequest[]) {
  await clickAdd();
  await claudeAnswered();
  await fireEvent.click(screen.getByRole('button', { name: 'Add to deck' }));
  await screen.findByText('Added to the deck.');
  return addRequests(requests)[0]?.body;
}

// What the review says adding `fillDag`'s word makes.
export const CARDS_FOR_DAG = 'Adding דג will make three cards: Reading, Writing, and Listening.';

export async function fillDag() {
  await fillInputs({ word: 'דג', wordPointed: 'דָּג', gloss: 'fish' });
  await choosePartOfSpeech('Other');
}

/**
 * Has the browser make a blob URL for each file it shows, and answers with a reader of the file an
 * element shows, as its name and type, since the stub's Anki gives each file its name as its bytes.
 */
export function trackShownFiles() {
  const blobs = new Map<string, Blob>();
  URL.createObjectURL = vi.fn((blob: Blob) => {
    const url = `blob:${blobs.size}`;
    blobs.set(url, blob);
    return url;
  });
  URL.revokeObjectURL = vi.fn();
  return async (element: Element | null) => {
    const blob = blobs.get(element?.getAttribute('src') ?? '');
    return blob === undefined ? undefined : { name: await blob.text(), type: blob.type };
  };
}

/** Waits for Claude's check to answer, since the review can't be confirmed before it does. */
export async function claudeAnswered() {
  await waitFor(() => {
    if (document.querySelector('[aria-label="Claude\'s check"][aria-busy="true"]') !== null) {
      throw new Error('Claude is still checking');
    }
  });
}

export async function pressCmdEnter() {
  await readingsLookedUp();
  await fireEvent.keyDown(window, { key: 'Enter', metaKey: true });
}

/**
 * Matches the element whose whole text, with its spaces collapsed, is `text`, for a message that
 * sets Hebrew apart in a `<bdi>`, which the default matcher would read as a separate element.
 */
export function wholeText(text: string) {
  function collapsed(element: Element) {
    return element.textContent?.replace(/\s+/g, ' ').trim();
  }
  // The innermost such element, rather than every ancestor that holds it too.
  return (_: string, element: Element | null) =>
    element !== null &&
    collapsed(element) === text &&
    [...element.children].every((child) => collapsed(child) !== text);
}

/** The texts `element` is described by, in order, as a screen reader reads them after its name. */
export function descriptions(element: HTMLElement): string[] {
  return (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter((id) => id !== '')
    .map((id) => document.getElementById(id)?.textContent?.trim() ?? '');
}

export function addButton() {
  return screen.getByRole('button', { name: 'Check and add' }) as HTMLButtonElement;
}

/** Fills in a word whose plural is irregular, so the page offers a card for it. */
export async function fillShulchan(gloss = 'table') {
  await fillInputs({ word: 'שולחן', wordPointed: 'שֻׁלְחָן', gloss });
  await chooseNoun('Masculine');
  await typeInto(input('Masculine plural, with niqqud'), 'שֻׁלְחָנוֹת');
}

/** Checks the box that offers a card for the word's first tricky form, which shows its fields. */
export async function checkTrickyForm() {
  const [first] = within(screen.getByRole('region', { name: 'Tricky forms' })).getAllByRole(
    'checkbox',
  );
  if (first === undefined) throw new Error('No tricky form is offered');
  await fireEvent.click(first);
}

/** Shows Comments, which waits behind a button until a word has one. */
export async function addComment() {
  await fireEvent.click(
    screen.getByRole('button', { name: '+ Add a comment to show with the answer' }),
  );
}
