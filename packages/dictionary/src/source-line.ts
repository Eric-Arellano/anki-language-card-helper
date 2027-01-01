// The shape of one line of kaikki.org's extract, as much of it as the index reads.
//
// **Open:** kaikki.org marks this postprocessed file deprecated and "will be removed", as it has
// since May 2025. The fallback is to filter the 24.8 GB all-language raw extract for
// `lang_code == "he"`. Compared on one dump, the raw lines are the same entries, with two
// differences that matter here. A category is a string, not `{ name }`. And a root category
// that Wiktionary puts on a whole page sits on each line of the page, outside its senses. Here,
// kaikki.org instead gives it to one entry by a scored guess, marked `"source": "w+disamb"`.
// Without that guess, the page's root is ambiguous unless its entries share one etymology, so
// the move would lose about 90 roots.

import { withoutDirectionControls } from '@anki-hebrew/hebrew/spelling/marks.ts';
import { z } from 'zod';

// A word or form, without the direction controls that wrap some of them.
export function withoutControls(text: string): string {
  return withoutDirectionControls(text).trim();
}

const hebrewText = z.string().transform(withoutControls);

const templateSchema = z.object({
  name: z.string(),
  args: z.record(z.string(), z.unknown()).default({}),
});

const formSchema = z.object({
  form: hebrewText,
  tags: z.array(z.string()).default([]),
  source: z.string().optional(),
  links: z.array(z.array(hebrewText)).optional(),
});

const senseSchema = z.object({
  glosses: z.array(z.string()).default([]),
  raw_glosses: z.array(z.string()).optional(),
  form_of: z.array(z.object({ word: hebrewText })).default([]),
  alt_of: z.array(z.object({ word: hebrewText })).default([]),
  categories: z.array(z.object({ name: z.string() })).default([]),
});

const lineSchema = z.object({
  word: hebrewText,
  pos: z.string(),
  lang_code: z.string(),
  etymology_number: z.union([z.string(), z.number()]).optional(),
  forms: z.array(formSchema).default([]),
  head_templates: z.array(templateSchema).default([]),
  etymology_templates: z.array(templateSchema).default([]),
  inflection_templates: z.array(templateSchema).default([]),
  senses: z.array(senseSchema).default([]),
});

export type SourceLine = z.infer<typeof lineSchema>;
export type Form = z.infer<typeof formSchema>;
export type Template = z.infer<typeof templateSchema>;
export type Sense = z.infer<typeof senseSchema>;

/** A parsed line, or `undefined` for one it can't read or not Hebrew. */
export function readLine(json: unknown): SourceLine | undefined {
  const parsed = lineSchema.safeParse(json);
  return parsed.success && parsed.data.lang_code === 'he' ? parsed.data : undefined;
}

export function templateNamed(templates: readonly Template[], name: string): Template | undefined {
  return templates.find((template) => template.name === name);
}

export function stringArg(template: Template | undefined, name: string): string | undefined {
  const value = template?.args[name];
  return typeof value === 'string' ? value : undefined;
}
