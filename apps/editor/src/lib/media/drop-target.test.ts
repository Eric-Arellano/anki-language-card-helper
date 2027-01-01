// @vitest-environment jsdom
import { describe, expect, test } from 'vitest';
import { boxForStrayRecording, draggedKinds, imageFieldAt, recordedFormAt } from './drop-target.ts';

describe('draggedKinds', () => {
  const image = { kind: 'file', type: 'image/png' };
  const recording = { kind: 'file', type: 'audio/mpeg' };
  const untyped = { kind: 'file', type: '' };
  const link = { kind: 'string', type: 'text/uri-list' };

  test.each([
    ['an image', [image], { audio: false, images: true }],
    ['a recording', [recording], { audio: true, images: false }],
    ['both', [image, recording], { audio: true, images: true }],
    ['a file of no known type', [untyped], { audio: false, images: true }],
    ['a link', [link], { audio: false, images: true }],
    ['what the browser says nothing about', [], { audio: false, images: true }],
  ])('tells the boxes for %s', (_, items, kinds) => {
    const event = Object.assign(new Event('dragover'), { dataTransfer: { items } });
    expect(draggedKinds(event as unknown as DragEvent)).toEqual(kinds);
  });
});

describe('imageFieldAt', () => {
  function page() {
    document.body.innerHTML =
      '<p id="outside"></p><div data-image-field="trickyForm1Prompt"><p><b id="inside"></b></p></div>';
  }

  test('names the field of the block holding the element, however deep', () => {
    page();
    expect(imageFieldAt(document.getElementById('inside'))).toBe('trickyForm1Prompt');
  });

  test.each([
    ['an element outside every block', () => document.getElementById('outside')],
    ['the window', () => window],
    ['nothing', () => null],
  ])('names nothing for %s', (_, element) => {
    page();
    expect(imageFieldAt(element())).toBeUndefined();
  });
});

describe('recordedFormAt', () => {
  test('names the form of the box holding the element, however deep', () => {
    document.body.innerHTML =
      '<fieldset data-recorded-form="verbPast"><p><b id="inside"></b></p></fieldset>';
    expect(recordedFormAt(document.getElementById('inside'))).toBe('verbPast');
  });

  test.each([
    ['an element outside every box', '<p id="target"></p>'],
    ['a box naming no form', '<fieldset data-recorded-form="other"><p id="target"></p></fieldset>'],
  ])('names nothing for %s', (_, html) => {
    document.body.innerHTML = html;
    expect(recordedFormAt(document.getElementById('target'))).toBeUndefined();
  });

  test('names nothing for the window', () => {
    expect(recordedFormAt(window)).toBeUndefined();
  });
});

describe('boxForStrayRecording', () => {
  describe('with one box', () => {
    test.each([false, true])('picks it, filled or not (%s)', (filled) => {
      expect(boxForStrayRecording([{ form: 'word', filled }])).toBe('word');
    });
  });

  describe('with two boxes', () => {
    test.each([
      [false, true, 'word'],
      [true, false, 'verbPast'],
      [false, false, undefined],
      [true, true, undefined],
    ] as const)('with the word filled %s and the past %s, picks %s', (word, verbPast, picked) => {
      expect(
        boxForStrayRecording([
          { form: 'word', filled: word },
          { form: 'verbPast', filled: verbPast },
        ]),
      ).toBe(picked);
    });
  });
});
