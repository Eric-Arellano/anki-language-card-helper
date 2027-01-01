import { lookUp } from '../lookup.ts';
import type { DictionaryEntry } from '../types.ts';
import { buildFixtureIndex } from './dictionary-index.ts';
import { localIndex } from './local-index.ts';

// The entries `real-entries.ts` can give a test, by title and pointed spelling, which two words can
// share, like צָרָה, “trouble” and “co-wife”. To add one, list it here and run `pnpm entries:update`.
const ENTRIES = [
  ['כלב', 'כֶּלֶב'],
  ['שולחן', 'שֻׁלְחָן'],
  ['מים', 'מַיִם'],
  ['כנף', 'כָּנָף'],
  ['רמקול', 'רַמְקוֹל'],
  ['דיבר', 'דִּבֵּר'],
  ['דובר', 'דֻּבַּר'],
  ['חדר', 'חָדַר'],
  ['טייל', 'טִיֵּל'],
  ['אמר', 'אָמַר'],
  ['ישב', 'יָשַׁב'],
  ['חיכה', 'חִכָּה'],
  ['הלך', 'הָלַךְ'],
  ['גדול', 'גָּדוֹל'],
  ['ישראלי', 'יִשְׂרְאֵלִי'],
  ['ספר', 'סֵפֶר'],
  ['ספר', 'סָפַר'],
  ['ספר', 'סַפָּר'],
  ['אכל', 'אָכַל'],
  ['שאל', 'שָׁאַל'],
  ['דוקטור', 'דּוֹקְטוֹר'],
  ['רופא', 'רוֹפֵא'],
  ['צרה', 'צָרָה'],
  ['קעקע', 'קִעְקֵעַ'],
  ['טלגרף', 'טִלְגְּרֵף'],
] as const;

/** What `lookUp` answers for each entry, from the fixture dictionary. */
export async function lookUpRealEntries(): Promise<DictionaryEntry[]> {
  const index = await buildFixtureIndex();
  try {
    const found = await Promise.all(
      ENTRIES.map(async ([title, pointed]) => {
        const { entries } = await lookUp(title, localIndex(index));
        const alike = entries.filter((other) => other.pointed === pointed);
        if (alike.length === 0) throw new Error(`${title} found no ${pointed}`);
        return alike;
      }),
    );
    return found.flat();
  } finally {
    index.remove();
  }
}
