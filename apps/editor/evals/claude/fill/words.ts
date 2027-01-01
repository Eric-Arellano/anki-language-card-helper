// The words that `pnpm eval fill` starts from, all in the fixture dictionary, so that every worktree asks
// about the same definitions.

/**
 * An entry, by its title and its niqqud, which can be one of several words spelled alike. `typed` is the
 * infinitive a learner would type, for a verb whose entry doesn't spell it without niqqud.
 */
export type FillWord = {
  title: string;
  pointed: string | undefined;
  partOfSpeech: string;
  typed?: string;
};

function word(
  title: string,
  pointed: string | undefined,
  partOfSpeech: string,
  typed?: string,
): FillWord {
  return { title, pointed, partOfSpeech, ...(typed !== undefined && { typed }) };
}

export const USUAL_WORDS: FillWord[] = [
  // The check once found a mistake in Claude's meanings for it: “bitch”, which Hebrew says with כלבה.
  word('כלב', 'כֶּלֶב', 'noun'),
  word('ספר', 'סֵפֶר', 'noun'),
  word('שולחן', 'שֻׁלְחָן', 'noun'),
  word('מים', 'מַיִם', 'noun'),
  word('עיר', 'עִיר', 'noun'),
  word('דלת', 'דֶּלֶת', 'noun'),
  word('אחות', 'אָחוֹת', 'noun'),
  word('ילדה', 'יַלְדָּה', 'noun'),
  word('הלך', 'הָלַךְ', 'verb'),
  word('אכל', 'אָכַל', 'verb'),
  word('דיבר', 'דִּבֵּר', 'verb'),
  word('שאל', 'שָׁאַל', 'verb'),
  word('ישב', 'יָשַׁב', 'verb'),
  word('חיכה', 'חִכָּה', 'verb'),
  word('השתמש', 'הִשְׁתַּמֵּשׁ', 'verb'),
  word('לקח', 'לָקַח', 'verb'),
  word('גדול', 'גָּדוֹל', 'adjective'),
  word('קשה', 'קָשֶׁה', 'adjective'),
  word('בדרך כלל', 'בְּדֶרֶךְ־כְּלָל', 'adverb'),
  word('חוץ מ־', 'חוּץ מִ־', 'preposition'),
];

// For a question that needs more words than the usual ones, such as how often the check finds a real
// mistake. None was picked for how Claude did on it.
export const MORE_WORDS: FillWord[] = [
  word('כלבה', 'כַּלְבָּה', 'noun'),
  word('חתול', 'חָתוּל', 'noun'),
  word('חתולה', 'חֲתוּלָה', 'noun'),
  word('ים', 'יָם', 'noun'),
  word('רוח', 'רוּחַ', 'noun'),
  word('אב', 'אָב', 'noun'),
  word('שנה', 'שָׁנָה', 'noun'),
  word('כנף', 'כָּנָף', 'noun'),
  word('רכב', 'רֶכֶב', 'noun'),
  word('אוכל', 'אֹֽכֶל', 'noun'),
  word('עין', 'עַיִן', 'noun'),
  word('ספר', 'סַפָּר', 'noun'),
  word('שמים', undefined, 'noun'),
  word('אמא', 'אִמָּא', 'noun'),
  word('רופא', 'רוֹפֵא', 'noun'),
  word('דוקטור', 'דּוֹקְטוֹר', 'noun'),
  word('דבר', 'דָּבָר', 'noun'),
  word('דבר', 'דֶּבֶר', 'noun'),
  word('שן', 'שֵׁן', 'noun'),
  word('נעל', 'נַעַל', 'noun'),
  word('כאב ראש', 'כְּאֵב רֹאשׁ', 'noun'),
  word('חום', 'חֹם', 'noun'),
  word('כדור רגל', 'כַּדּוּר־רֶגֶל', 'noun'),
  word('פרה', 'פָּרָה', 'noun'),
  word('פרא', 'פֶּרֶא', 'noun'),
  word('שאלה', 'שְׁאֵלָה', 'noun'),
  word('גן', 'גַּן', 'noun'),
  word('גינה', 'גִּנָּה', 'noun'),
  word('צרה', 'צָרָה', 'noun'),
  word('בושה', 'בּוּשָׁה', 'noun'),
  word('בהלה', 'בֶּהָלָה', 'noun'),
  word('רמקול', 'רַמְקוֹל', 'noun'),
  word('חירשות', 'חֵרְשׁוּת', 'noun'),
  word('הרשאה', 'הַרְשָׁאָה', 'noun'),
  word('שנה', 'שָׁנָה', 'verb'),
  word('אמר', 'אָמַר', 'verb'),
  word('חדר', 'חָדַר', 'verb'),
  word('ידע', 'יָדַע', 'verb'),
  word('רכב', 'רָכַב', 'verb'),
  word('נשר', 'נָשַׁר', 'verb', 'לנשור'),
  word('ילד', 'יָלַד', 'verb'),
  word('נולד', 'נוֹלַד', 'verb'),
  word('ספר', 'סָפַר', 'verb'),
  word('פינה', 'פִּנָּה', 'verb'),
  word('דובר', 'דֻּבַּר', 'verb'),
  word('רקד', 'רָקַד', 'verb'),
  word('נשאר', 'נִשְׁאַר', 'verb', 'להישאר'),
  word('למד', 'לָמַד', 'verb'),
  word('טייל', 'טִיֵּל', 'verb', 'לטייל'),
  word('הוציא', 'הוֹצִיא', 'verb'),
  word('קעקע', 'קִעְקֵעַ', 'verb'),
  word('ביהל', 'בִּהֵל', 'verb'),
  word('פנה', 'פָּנָה', 'verb'),
  word('התעלם', 'הִתְעַלֵּם', 'verb'),
  word('אחר', 'אַחֵר', 'adjective'),
  word('ישראלי', 'יִשְׂרְאֵלִי', 'adjective'),
  word('תדיר', 'תָּדִיר', 'adjective'),
  word('יש', 'יֵשׁ', 'adverb'),
  word('בינתיים', 'בֵּינְתַיִם', 'adverb'),
  word('צרפת', 'צָרְפַת', 'other'),
];
