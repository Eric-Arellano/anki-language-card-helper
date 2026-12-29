import { createHash } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { fixtureMedia } from '#tests/fixture-media.ts';
import { withGain } from './mp3-gain.ts';

function joined(...parts: Uint8Array[]) {
  return new Uint8Array(parts.flatMap((part) => [...part]));
}

function ascii(text: string) {
  return new TextEncoder().encode(text);
}

const mono = fixtureMedia('tone-forvo-mono.mp3');
const louder = withGain(mono, 4) ?? new Uint8Array();
// Holds what would pass for a frame, as the picture in Forvo's tag can.
const leadingTag = joined(ascii('ID3'), new Uint8Array([4, 0, 0, 0, 0, 0, 4]), mono.slice(0, 4));

describe('withGain', () => {
  // ffmpeg decodes each of these 6.02 dB louder than its fixture, which is four steps.
  test.each([
    [
      'mono, as most of Forvo is',
      'tone-forvo-mono.mp3',
      'b39f050218275f207ab98088d82510b9b488242d',
    ],
    ['stereo', 'tone-forvo-stereo.mp3', 'c8bbc1b6579f096d2dc68f62ed0266263c1932ba'],
    ['MPEG 2, for low rates', 'tone.mp3', '91dc3b26572364f70f0359539ee8522178b02fe7'],
  ])('turns up %s', (_, filename, sha1) => {
    const changed = withGain(fixtureMedia(filename), 4) ?? '';
    expect(createHash('sha1').update(changed).digest('hex')).toBe(sha1);
  });

  test('gives the same bytes back when turned up and then down', () => {
    expect(withGain(louder, -4)).toEqual(mono);
  });

  test('stops at the loudest and quietest a frame can say', () => {
    expect(withGain(mono, 1000)).toEqual(withGain(mono, 255));
    expect(withGain(mono, -1000)).toEqual(withGain(mono, -255));
  });

  test.each(['TAG', 'APETAGEX'])('leaves the tags around the sound alone, ending in %s', (name) => {
    const trailingTag = joined(ascii(name), new Uint8Array(125));
    expect(withGain(joined(leadingTag, leadingTag, mono, trailingTag), 4)).toEqual(
      joined(leadingTag, leadingTag, louder, trailingTag),
    );
  });

  test('leaves a last frame that was cut short', () => {
    const cut = mono.slice(0, 100);
    expect(withGain(joined(mono, cut), 4)).toEqual(joined(louder, cut));
  });

  describe('for bytes it does not know', () => {
    const withChecksum = mono.slice();
    withChecksum[1] = 0xfa;

    test.each([
      ['no bytes', new Uint8Array()],
      ['another format', ascii('RIFF, not an MP3')],
      ['a frame with a checksum', withChecksum],
      ['something else after the frames', joined(mono, ascii('what is this?'))],
      ['a tag with no sound', leadingTag],
    ])('changes nothing in %s', (_, bytes) => {
      expect(withGain(new Uint8Array(bytes), 4)).toBeUndefined();
    });
  });
});
