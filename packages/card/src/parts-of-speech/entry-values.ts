// How the values that a dictionary entry gives an input fill it, or are offered as its choices.

export type Choices<Inputs> = { [Key in keyof Inputs]?: NonNullable<Inputs[Key]>[] };

export function onlyValue(values: readonly string[]): string {
  return values.length === 1 ? (values[0] ?? '') : '';
}

export function choicesAmong<T>(values: readonly T[]): T[] | undefined {
  return values.length > 1 ? [...values] : undefined;
}
