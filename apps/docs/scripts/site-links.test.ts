import { describe, expect, it } from 'vitest';
import {
  checkSiteLinks,
  comparePublishedPaths,
  judgeExternalResponse,
  servedPagePaths,
} from './site-links.ts';

const siteRoot = new URL('https://eric-arellano.github.io/anki-language-card-helper/');

const studying = {
  path: 'studying/index.html',
  html: '<h1 id="_top">Studying</h1><h2 id="tldr">tl;dr</h2><h2 id="קריאה">קריאה</h2>',
};

function checkPage(path: string, html: string) {
  const pages = [studying, { path, html }];
  const files = new Set([...pages.map((page) => page.path), 'index.html', 'favicon.svg']);
  return checkSiteLinks(siteRoot, files, pages);
}

function brokenLinksIn(path: string, html: string) {
  return checkPage(path, html).brokenLinks.map(({ href, reason }) => ({ href, reason }));
}

describe('checkSiteLinks', () => {
  describe('a link to a page of the site', () => {
    it('passes when written relatively, under the base path, or without its slash', () => {
      const html = `
        <a href="../studying/">a</a>
        <a href="/anki-language-card-helper/studying/">b</a>
        <a href="../studying">c</a>
        <a href="https://eric-arellano.github.io/anki-language-card-helper/">d</a>
        <a href="/anki-language-card-helper">e</a>
        <link rel="icon" href="/anki-language-card-helper/favicon.svg">`;
      expect(checkPage('voice/index.html', html).brokenLinks).toEqual([]);
    });

    it('fails when the page is missing', () => {
      expect(brokenLinksIn('voice/index.html', '<a href="../sharing/">Sharing</a>')).toEqual([
        { href: '../sharing/', reason: 'leads to no page or file' },
      ]);
    });

    it('is listed once per page, however often the page links to it', () => {
      const html = '<a href="../sharing/">a</a><a href="../sharing/">b</a>';
      expect(brokenLinksIn('voice/index.html', html)).toHaveLength(1);
    });

    it('fails when it is not a URL, or its percent-encoding is broken', () => {
      const html = '<a href="https://">a</a><a href="../100%/">b</a>';
      expect(brokenLinksIn('voice/index.html', html)).toEqual([
        { href: 'https://', reason: 'is not a valid URL' },
        { href: '../100%/', reason: 'leads to no page or file' },
      ]);
    });

    it('fails when written from the host, without the base path', () => {
      expect(brokenLinksIn('voice/index.html', '<a href="/studying/">Studying</a>')).toEqual([
        {
          href: '/studying/',
          reason: 'leads outside the site, which is under /anki-language-card-helper/',
        },
      ]);
    });
  });

  describe('a picture', () => {
    it('fails when its src or any srcset candidate is missing', () => {
      const html = `
        <img src="../_astro/hero.webp">
        <img src="../favicon.svg" srcset="../favicon.svg 1x, ../_astro/big.webp 2x">`;
      expect(brokenLinksIn('voice/index.html', html)).toEqual([
        { href: '../_astro/hero.webp', reason: 'leads to no page or file' },
        { href: '../_astro/big.webp', reason: 'leads to no page or file' },
      ]);
    });
  });

  describe('an #anchor', () => {
    it('passes when the page has the id, percent-encoded or not', () => {
      const html =
        '<a href="#_top">top</a><a href="../studying/#tldr">a</a><a href="../studying/#%D7%A7%D7%A8%D7%99%D7%90%D7%94">b</a><a href="#">c</a><h1 id="_top">Voice</h1>';
      expect(checkPage('voice/index.html', html).brokenLinks).toEqual([]);
    });

    it('fails when the page it leads to has no such id', () => {
      expect(brokenLinksIn('voice/index.html', '<a href="../studying/#gone">a</a>')).toEqual([
        { href: '../studying/#gone', reason: 'has no #gone on studying/index.html' },
      ]);
    });

    it('fails when its own page has no such id', () => {
      expect(brokenLinksIn('index.html', '<a href="#gone">a</a>')).toEqual([
        { href: '#gone', reason: 'has no #gone on index.html' },
      ]);
    });

    it('is not checked on a file that is not a page', () => {
      expect(checkPage('index.html', '<img src="favicon.svg#icon">').brokenLinks).toEqual([]);
    });
  });

  describe('an outside link', () => {
    it('is listed once per URL without its anchor, with the pages that link to it', () => {
      const pages = [
        {
          path: 'index.html',
          html: '<a href="https://forvo.com/#a">a</a><a href="https://forvo.com/#b">b</a>',
        },
        { path: 'voice/index.html', html: '<a href="https://forvo.com/">c</a>' },
      ];
      expect(checkSiteLinks(siteRoot, new Set(pages.map((page) => page.path)), pages)).toEqual({
        brokenLinks: [],
        externalLinks: new Map([['https://forvo.com/', ['index.html', 'voice/index.html']]]),
      });
    });

    it('skips a scheme other than http and https', () => {
      expect(checkPage('index.html', '<a href="mailto:a@example.com">mail</a>')).toEqual({
        brokenLinks: [],
        externalLinks: new Map(),
      });
    });
  });

  describe('markup that is no link', () => {
    it('skips scripts, comments and the canonical URL', () => {
      const html = `
        <link rel="canonical" href="https://eric-arellano.github.io/anki-language-card-helper/404/">
        <script>const a = '<a href="gone/">';</script>
        <!-- <a href="gone/"> -->`;
      expect(checkPage('404.html', html).brokenLinks).toEqual([]);
    });
  });

  describe('an attribute', () => {
    it.each([
      ['with a named entity', '"https://example.com/?a=1&amp;b=2"'],
      ['with a decimal entity', '"https://example.com/?a=1&#38;b=2"'],
      ['with a hex entity', '"https://example.com/?a=1&#x26;b=2"'],
      ['in single quotes', "'https://example.com/?a=1&amp;b=2'"],
      ['without quotes', 'https://example.com/?a=1&amp;b=2'],
    ])('is read %s', (_, value) => {
      expect(checkPage('index.html', `<a href=${value}>a</a>`).externalLinks).toEqual(
        new Map([['https://example.com/?a=1&b=2', ['index.html']]]),
      );
    });
  });
});

describe('servedPagePaths', () => {
  it('names each page by its URL, without the 404 page or other files', () => {
    const files = ['index.html', 'he/index.html', 'he/voice/index.html', '404.html', 'favicon.svg'];
    expect(servedPagePaths(files)).toEqual(['', 'he/', 'he/voice/']);
  });
});

describe('comparePublishedPaths', () => {
  it('finds a published page that is gone and a new one not listed', () => {
    expect(comparePublishedPaths(['', 'he/voice/'], ['', 'he/claude/'])).toEqual({
      missing: ['he/voice/'],
      unlisted: ['he/claude/'],
    });
  });
});

describe('judgeExternalResponse', () => {
  it.each([
    [{ status: 200 }, 'reachable'],
    [{ status: 404 }, 'gone'],
    [{ status: 410 }, 'gone'],
    [{ status: 403 }, 'unsure'],
    [{ status: 429 }, 'unsure'],
    [{ status: 503 }, 'unsure'],
    [{ error: 'timeout' }, 'unsure'],
  ] as const)('judges %o as %s', (response, expected) => {
    expect(judgeExternalResponse(response)).toBe(expected);
  });
});
