export const fileListTextPreviewBytes = 256 * 1024;

export function findFileListTextMatches(text: string, query: string) {
  if (!query) return [];
  const source = text.toLowerCase();
  const needle = query.toLowerCase();
  let index = source.indexOf(needle);
  if (index < 0) return [];

  let starts: number[] | undefined;
  let ends: number[] | undefined;
  if (source.length !== text.length) {
    // Lowercasing can expand characters. Map folded offsets back to the original text.
    starts = [];
    ends = [];
    let start = 0;
    for (const character of text) {
      const end = start + character.length;
      const length = character.toLowerCase().length;
      for (let unit = 0; unit < length; unit++) {
        starts.push(start);
        ends.push(end);
      }
      start = end;
    }
  }

  const matches: { start: number; end: number }[] = [];
  while (index >= 0) {
    const end = index + needle.length;
    matches.push({ start: starts?.[index] ?? index, end: ends?.[end - 1] ?? end });
    index = source.indexOf(needle, end);
  }
  return matches;
}

const textTypes = new Set([
  "application/javascript", "application/json", "application/ndjson", "application/sql", "application/toml",
  "application/x-ndjson", "application/x-yaml", "application/xml", "application/yaml",
]);

const textExtensions = new Set([
  "cfg", "conf", "css", "csv", "diff", "env", "htm", "html", "ini", "js", "json", "jsonl", "jsx",
  "log", "markdown", "md", "mdx", "mjs", "ndjson", "patch", "py", "sh", "sql", "toml", "ts", "tsv",
  "tsx", "txt", "vue", "xml", "yaml", "yml",
]);

export function isFileListText(name: string, type: string | undefined) {
  if (type && type !== "application/octet-stream") {
    return type.startsWith("text/") || textTypes.has(type) || type.endsWith("+json") || type.endsWith("+xml");
  }
  const dot = name.lastIndexOf(".");
  return dot >= 0 && textExtensions.has(name.slice(dot + 1).trim().toLowerCase());
}

function responseDecoder(response: Response) {
  const charset = response.headers.get("content-type")?.match(/;\s*charset\s*=\s*"?([^;"\s]+)/i)?.[1];
  try {
    return new TextDecoder(charset);
  } catch {
    return new TextDecoder();
  }
}

export async function readFileListText(url: string, { signal }: { signal: AbortSignal }) {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    void response.body?.cancel().catch(() => {});
    throw new Error(`Text preview returned HTTP ${response.status}.`);
  }
  if (!response.body) return { text: "", truncated: false };

  const decoder = responseDecoder(response);
  const reader = response.body.getReader();
  let text = "";
  let remaining = fileListTextPreviewBytes;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return { text: text + decoder.decode(), truncated: false };
      if (value.byteLength > remaining) {
        text += decoder.decode(value.subarray(0, remaining), { stream: true });
        void reader.cancel().catch(() => {});
        return { text, truncated: true };
      }
      text += decoder.decode(value, { stream: true });
      remaining -= value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
}
