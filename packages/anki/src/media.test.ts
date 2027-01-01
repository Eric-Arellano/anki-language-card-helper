import { describe, expect, test } from 'vitest';
import {
  ankiFieldAsLines,
  ankiFieldAsLinesOfRuns,
  imagesToAnkiFieldHtml,
  soundsInAnkiField,
  soundToAnkiField,
  splitImages,
} from './media.ts';
import { realField } from './testing/real-notes.ts';

describe('imagesToAnkiFieldHtml', () => {
  test('wraps each image in its own div', () => {
    expect(
      imagesToAnkiFieldHtml([
        'paste-997ad7d7a4d8a304cb811c9453e72c85a2fe5437.jpg',
        'paste-bc38c0336cc7bbc1cb96638340e10ed882aed1ea.jpg',
      ]),
    ).toBe(
      '<div><img src="paste-997ad7d7a4d8a304cb811c9453e72c85a2fe5437.jpg"></div>' +
        '<div><img src="paste-bc38c0336cc7bbc1cb96638340e10ed882aed1ea.jpg"></div>',
    );
  });

  test('escapes a name so it stays inside the attribute', () => {
    expect(imagesToAnkiFieldHtml(['a&b"><script>.jpg'])).toBe(
      '<div><img src="a&amp;b&quot;&gt;&lt;script&gt;.jpg"></div>',
    );
  });
});

describe('splitImages', () => {
  describe('in the wrappers the deck holds', () => {
    test.each([
      ['a bare image with an alt', realField('כלב', 'Images'), ['dog-on-a-beach.jpg']],
      [
        'an image in a div',
        realField('בית', 'Images'),
        ['paste-997ad7d7a4d8a304cb811c9453e72c85a2fe5437.jpg'],
      ],
      ['an image with an uppercase extension', realField('בית כנסת', 'Images'), ['synagogue.JPG']],
      [
        'two images on two lines',
        realField('דרך', 'Images'),
        ['dirt-road.jpg', 'fork-in-the-road.jpg'],
      ],
      [
        'two images side by side, one with no alt',
        realField('ילד', 'Images'),
        ['boy-by-a-stream.jpg', 'paste-7d99cd0a8447a41edf80eab9f3c4951a7034b6c8.jpg'],
      ],
      [
        'two images in their own divs',
        realField('כרטיס', 'Images'),
        ['paste-2bdfe949b5c694fba9870569e3b56e8095bea0fa.jpg', 'theatre-ticket.jpg'],
      ],
      [
        'an image in nested divs',
        realField('שכונה', 'Images'),
        [
          'paste-a3fdf5984f0fdf990de3ad910b5c7f379e227fe0.jpg',
          'paste-2e8eb9af03728028e2141d8e0d7a01d1ebc84a74.jpg',
        ],
      ],
    ])('finds %s, and leaves no text', (_, html, images) => {
      expect(splitImages(html)).toEqual({ text: '', images });
    });

    test('keeps a tricky form prompt’s text, without the blank lines before its image', () => {
      expect(splitImages(realField('כלב', 'Tricky form 1 prompt'))).toEqual({
        text: 'female dog',
        images: ['white-puppy.jpg'],
      });
    });
  });

  test('decodes a name, and finds it whatever quotes it', () => {
    expect(splitImages(`<img src="a&amp;b.jpg"><img src='c.jpg'><img src=d.jpg>`).images).toEqual([
      'a&b.jpg',
      'c.jpg',
      'd.jpg',
    ]);
  });

  test('reads past a > inside an alt', () => {
    expect(splitImages('<img alt="a > b" src="a.jpg">')).toEqual({ text: '', images: ['a.jpg'] });
  });

  test('keeps the line breaks and divs inside the text', () => {
    expect(splitImages('<div>one</div>two<br>three<br><img src="a.jpg">')).toEqual({
      text: '<div>one</div>two<br>three',
      images: ['a.jpg'],
    });
  });

  test('leaves an image with no file in the text', () => {
    expect(splitImages('<img alt="lost">')).toEqual({ text: '<img alt="lost">', images: [] });
  });
});

describe('soundToAnkiField', () => {
  test('escapes a name the way Anki does', () => {
    expect(soundToAnkiField('a&b.mp3')).toBe('[sound:a&amp;b.mp3]');
  });
});

describe('soundsInAnkiField', () => {
  test('reads a real Audio field', () => {
    expect(soundsInAnkiField(realField('בית ספר', 'Audio'))).toEqual([
      'pronunciation_he_בית_ספר.mp3',
    ]);
  });

  test('reads each sound in order, decoding what soundToAnkiField escaped', () => {
    expect(soundsInAnkiField(`${soundToAnkiField('a&b.mp3')}${soundToAnkiField('c.mp3')}`)).toEqual(
      ['a&b.mp3', 'c.mp3'],
    );
  });
});

describe('ankiFieldAsLines', () => {
  test('splits lines at line breaks and divs, and drops other tags', () => {
    expect(ankiFieldAsLines('<b>dog</b><br>hound<div>cur</div>')).toEqual(['dog', 'hound', 'cur']);
  });

  test('decodes entities', () => {
    expect(ankiFieldAsLines('a &lt; b &amp; c')).toEqual(['a < b & c']);
  });

  test('names each image by its file, after the text', () => {
    expect(ankiFieldAsLines(realField('דרך', 'Images'))).toEqual([
      'Image: dirt-road.jpg',
      'Image: fork-in-the-road.jpg',
    ]);
  });

  test('names each recording by its file, on a line of its own', () => {
    const recording = soundToAnkiField('pronunciation_he_דג.mp3');
    expect(ankiFieldAsLines(`fish${recording}in the sea`)).toEqual([
      'fish',
      'Recording: pronunciation_he_דג.mp3',
      'in the sea',
    ]);
  });
});

describe('ankiFieldAsLinesOfRuns', () => {
  test('marks what is bold, and joins text that other tags split', () => {
    const [first] = ankiFieldAsLinesOfRuns(realField('אמא', 'Examples'));
    expect(first).toEqual([
      { text: 'אמא', bold: true },
      { text: ' שלי מבשלת ארוחת ערב. — My mom is cooking dinner.', bold: false },
    ]);
  });

  test('keeps bold going over a line break', () => {
    expect(ankiFieldAsLinesOfRuns('<strong>dog<br>hound</strong> cur')).toEqual([
      [{ text: 'dog', bold: true }],
      [
        { text: 'hound', bold: true },
        { text: ' cur', bold: false },
      ],
    ]);
  });
});
