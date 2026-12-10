import { navigationStylesMatch } from "./docs-interaction-styles.ts";

const url = process.env.DOCS_URL;

if (!url) {
  throw new Error("DOCS_URL is required");
}

try {
  const signal = AbortSignal.timeout(2_000);
  const [page, styles] = await Promise.all([
    fetch(url, { signal }),
    fetch(new URL("_docs-interactions/styles.css", url), { signal }),
  ]);
  if (!page.ok || !styles.ok) throw new Error("Documentation page or interaction stylesheet is unavailable");

  const [html, css] = await Promise.all([page.text(), styles.text()]);
  if (!navigationStylesMatch(html, css)) {
    throw new Error("Rendered navigation and interaction styles must use the same component build");
  }
} catch {
  process.exitCode = 1;
}
