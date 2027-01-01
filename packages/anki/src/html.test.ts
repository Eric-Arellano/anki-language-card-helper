import { describe, expect, test } from 'vitest';
import {
  ankiFieldHtmlToText,
  ankiFieldHtmlToTextarea,
  splitAtLineBreaks,
  textareaToAnkiFieldHtml,
  textToAnkiFieldHtml,
} from './html.ts';

describe('ankiFieldHtmlToText', () => {
  test('turns line breaks into spaces and drops other tags', () => {
    expect(ankiFieldHtmlToText('f: כַּלְבָּה<br>m.pl: כְּלָבִים<BR />f.pl: <b>כְּלָבוֹת</b>')).toBe(
      'f: כַּלְבָּה m.pl: כְּלָבִים f.pl: כְּלָבוֹת',
    );
  });

  test('decodes named and numeric entities', () => {
    expect(ankiFieldHtmlToText('Facts &amp; more &lt;&gt; &quot;&apos;')).toBe(
      `Facts & more <> "'`,
    );
    expect(ankiFieldHtmlToText('&#1499;&#x5DC;&#X5D1;')).toBe('כלב');
    expect(ankiFieldHtmlToText('pl:&nbsp;דָּגִים')).toBe(`pl:${String.fromCodePoint(0xa0)}דָּגִים`);
  });

  test('leaves an entity it does not know as it is', () => {
    expect(ankiFieldHtmlToText('&bogus; &#99999999;')).toBe('&bogus; &#99999999;');
    expect(ankiFieldHtmlToText('&constructor; &toString;')).toBe('&constructor; &toString;');
  });

  test('trims', () => {
    expect(ankiFieldHtmlToText(' <div>דג</div> ')).toBe('דג');
  });
});

describe('splitAtLineBreaks', () => {
  test('splits at each way of writing a line break, keeping the HTML and blank lines', () => {
    expect(splitAtLineBreaks('f: <b>גְּדוֹלָה</b><br>m.pl: גְּדוֹלִים<BR />f.pl: גְּדוֹלוֹת<br/>')).toEqual([
      'f: <b>גְּדוֹלָה</b>',
      'm.pl: גְּדוֹלִים',
      'f.pl: גְּדוֹלוֹת',
      '',
    ]);
  });
});

describe('textToAnkiFieldHtml', () => {
  test('escapes the characters HTML would read as markup', () => {
    expect(textToAnkiFieldHtml('salt & <pepper>')).toBe('salt &amp; &lt;pepper&gt;');
  });

  test('round-trips through ankiFieldHtmlToText', () => {
    expect(ankiFieldHtmlToText(textToAnkiFieldHtml('a &amp; <b>'))).toBe('a &amp; <b>');
  });
});

describe('textareaToAnkiFieldHtml', () => {
  test('turns each new line into a line break', () => {
    expect(textareaToAnkiFieldHtml('f: גְּדוֹלָה\nm.pl: גְּדוֹלִים\r\nf.pl: גְּדוֹלוֹת')).toBe(
      'f: גְּדוֹלָה<br>m.pl: גְּדוֹלִים<br>f.pl: גְּדוֹלוֹת',
    );
  });

  test('keeps the HTML the learner typed', () => {
    expect(textareaToAnkiFieldHtml('<b>bold</b> &amp; more')).toBe('<b>bold</b> &amp; more');
  });
});

describe('ankiFieldHtmlToTextarea', () => {
  test('turns each line break into a new line, and keeps the rest of the HTML', () => {
    expect(ankiFieldHtmlToTextarea('f: גְּדוֹלָה<br>m.pl:&nbsp;<b>גְּדוֹלִים</b><BR />f.pl')).toBe(
      'f: גְּדוֹלָה\nm.pl:&nbsp;<b>גְּדוֹלִים</b>\nf.pl',
    );
  });
});
