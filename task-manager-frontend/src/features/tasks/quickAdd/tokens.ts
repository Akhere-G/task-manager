export interface Extraction<T> {
  value: T | null;
  rest: string;
}

export function takeToken<T>(
  text: string,
  pattern: RegExp,
  read: (match: RegExpExecArray) => T | null,
): Extraction<T> {
  for (const match of text.matchAll(pattern)) {
    const value = read(match);
    if (value === null) continue;
    const before = text.slice(0, match.index);
    const after = text.slice(match.index + match[0].length);
    return { value, rest: `${before} ${after}` };
  }
  return { value: null, rest: text };
}

export function tokenPattern(source: string): RegExp {
  return new RegExp(`(?<!\\S)(?:${source})(?![^\\s,.;!?])`, "giu");
}
