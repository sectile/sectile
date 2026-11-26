import type { CodeLanguage } from "./highlight-example-code.ts";

export interface PlaygroundCodeHighlight {
  code: string;
  language: CodeLanguage;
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
  const key = `${highlight.language}\0${highlight.code}`;
  if (!highlights.has(key)) retain(key, Promise.resolve(highlight));
}

export function preparePlaygroundCodeHighlight(code: string, language: CodeLanguage) {
  const key = `${language}\0${code}`;
  const cached = highlights.get(key);
  const result = cached ?? import("./highlight-example-code.ts").then(async ({ highlightExampleCode }) => ({
    code,
    language,
    html: await highlightExampleCode(code, language),
  })).catch((error: unknown) => {
    if (highlights.get(key) === result) highlights.delete(key);
    throw error;
  });
  retain(key, result);
  return result;
}
