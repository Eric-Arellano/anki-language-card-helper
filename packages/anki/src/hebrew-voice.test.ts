import { describe, expect, test } from 'vitest';
import { pickHebrewVoice } from './hebrew-voice.ts';

// As browsers list them.
const SAMANTHA = { name: 'Samantha', lang: 'en-US', localService: true };
const CARMIT = { name: 'Carmit', lang: 'he-IL', localService: true };
const CARMIT_ENHANCED = { name: 'Carmit (Enhanced)', lang: 'he-IL', localService: true };
const ASAF = { name: 'Microsoft Asaf - Hebrew (Israel)', lang: 'he-IL', localService: true };
const HILA_ONLINE = {
  name: 'Microsoft Hila Online (Natural) - Hebrew (Israel)',
  lang: 'he-IL',
  localService: false,
};
// As Chromium's `TtsPlatformImpl.java` names them, from Java's `Locale`.
const ANDROID = { name: 'Hebrew Israel', lang: 'he_IL', localService: true };
const ANDROID_OLD_CODE = { name: 'Hebrew Israel', lang: 'iw_IL', localService: true };

describe('pickHebrewVoice', () => {
  test.each([
    [
      'the voice the templates name, wherever it is listed',
      [CARMIT, CARMIT_ENHANCED],
      CARMIT_ENHANCED,
    ],
    ['the first Hebrew voice without that one', [SAMANTHA, CARMIT, ASAF], CARMIT],
    ['a voice on the computer over one a server speaks', [HILA_ONLINE, ASAF], ASAF],
    ['a voice Android lists', [SAMANTHA, ANDROID], ANDROID],
    ['a voice Android lists under the old code', [SAMANTHA, ANDROID_OLD_CODE], ANDROID_OLD_CODE],
    ['no voice when only a server speaks Hebrew', [SAMANTHA, HILA_ONLINE], undefined],
    ['no voice before the browser has listed any', [], undefined],
  ])('picks %s', (_, voices, expected) => {
    expect(pickHebrewVoice(voices)).toBe(expected);
  });
});
