import { describe, expect, test } from 'vitest';
import { hasConsonantalYodOrVav, hasUnwrittenVav, hasUnwrittenYod } from './ktiv-male.ts';

describe('hasConsonantalYodOrVav', () => {
  test.each([
    ['לְטַיֵּל', true],
    ['לְהִתְכַּוֵּן', true],
    ['לְהַרְוִיחַ', true],
    ['לְיַשֵּׁם', true],
    ['לְדַבֵּר', false],
    ['לָקוּם', false],
    ['לִהְיוֹת', false],
    ['יֶלֶד', false],
  ])('answers %s with %s', (text, expected) => {
    expect(hasConsonantalYodOrVav(text)).toBe(expected);
  });

  test('answers the same whatever the order of combining marks', () => {
    // The dagesh before the tsere.
    expect(hasConsonantalYodOrVav('לְטַי\u05BC\u05B5ל')).toBe(true);
  });
});

describe('hasUnwrittenYod', () => {
  test.each([
    ['לְהִשָּׁאֵר', true],
    ['לְהִכָּנֵס', true],
    ['לְהִשָּׂרֵף', true],
    ['לְהֵעָלֵם', true],
    ['לְהֵרָדֵם', true],
    ['לְהִתְלַבֵּשׁ', false],
    ['לִשְׁמֹר', false],
    ['לְהַגִּיד', false],
    ['לְדַבֵּר', false],
    ['לְהָבִין', false],
    ['טִיֵּל', false],
  ])('answers %s with %s', (text, expected) => {
    expect(hasUnwrittenYod(text)).toBe(expected);
  });

  test('answers the same whatever the order of combining marks', () => {
    // The shin dot before the qamats and dagesh.
    expect(hasUnwrittenYod('לְהִש\u05C1\u05B8\u05BCאֵר')).toBe(true);
  });
});

describe('hasUnwrittenVav', () => {
  test.each([
    ['מְדֻבָּר', true],
    ['מְבֹרָךְ', true],
    ['מְדַבֵּר', false],
    ['אוֹכֵל', false],
    ['הוֹוֶה', false],
  ])('answers %s with %s', (text, expected) => {
    expect(hasUnwrittenVav(text)).toBe(expected);
  });

  test('answers the same whatever the order of combining marks', () => {
    // בֹּשׁ, with the dagesh before the holam.
    expect(hasUnwrittenVav('ב\u05BC\u05B9ש\u05C1')).toBe(true);
  });
});
