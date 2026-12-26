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

describe('pickHebrewVoice', () => {
  test.each([
    [
      'the voice the templates name, wherever it is listed',
      [CARMIT, CARMIT_ENHANCED],
      CARMIT_ENHANCED,
    ],
    ['the first Hebrew voice without that one', [SAMANTHA, CARMIT, ASAF], CARMIT],
    ['a voice on the computer over one a server speaks', [HILA_ONLINE, ASAF], ASAF],
    ['no voice when only a server speaks Hebrew', [SAMANTHA, HILA_ONLINE], undefined],
    ['no voice before the browser has listed any', [], undefined],
  ])('picks %s', (_, voices, expected) => {
    expect(pickHebrewVoice(voices)).toBe(expected);
  });
});
