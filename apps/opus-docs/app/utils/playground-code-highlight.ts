import type { CodeLanguage } from "./syntax-highlighting.ts";

export interface PlaygroundCodeHighlight {
  code: string;
  language: CodeLanguage;
  gutter: boolean;
  html: string;
}

const cacheLimit = 96;
const highlights = new Map<string, Promise<PlaygroundCodeHighlight>>();

function retain(key: string, result: Promise<PlaygroundCodeHighlight>) {
  highlights.delete(key);
  highlights.set(key, result);
  if (highlights.size > cacheLimit) highlights.delete(highlights.keys().next().value!);
}

export function rememberPlaygroundCodeHighlight(highlight: PlaygroundCodeHighlight) {
  const key = `${highlight.language}\0${highlight.gutter}\0${highlight.code}`;
  if (!highlights.has(key)) retain(key, Promise.resolve(highlight));
}

export function preparePlaygroundCodeHighlight(code: string, language: CodeLanguage, gutter = false) {
  const key = `${language}\0${gutter}\0${code}`;
  const cached = highlights.get(key);
  const result = cached ?? import("./syntax-highlighting.ts").then(async ({ highlightExampleCode }) => ({
    code,
    language,
    gutter,
    html: await highlightExampleCode(code, language, gutter),
  })).catch((error: unknown) => {
    if (highlights.get(key) === result) highlights.delete(key);
    throw error;
  });
  retain(key, result);
  return result;
}
