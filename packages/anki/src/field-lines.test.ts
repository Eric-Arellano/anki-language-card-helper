import { describe, expect, test } from 'vitest';
import { ankiFieldAsLines, ankiFieldAsLinesOfRuns } from './field-lines.ts';
import { soundToAnkiField } from './media.ts';
import { realField } from './testing/real-notes.ts';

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
