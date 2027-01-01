/** An English list: “Reading and Writing”. */
export const andList = new Intl.ListFormat('en', { type: 'conjunction' });

/** Each of `meanings` in quotes, as an English list: “to go” and “to walk”. */
export function quotedList(meanings: readonly string[]): string {
  return andList.format(meanings.map((meaning) => `“${meaning}”`));
}
