import type { RendererPlugin } from "nuxt/server";

const scopeMarker = /<!--playground-example-scopes:((?:data-v-[\da-f]{8} ?)+)-->/g;

export default (({ hooks }) => {
  hooks.hook("render:html", (html) => {
    if (!html.body.some(fragment => fragment.includes("<!--playground-example-scopes:"))) return;

    const head = html.head.join("");
    const styles = [...head.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>|<link\b[^>]*\srel="stylesheet"[^>]*>/g)]
      .flatMap(([tag]) => {
        const scopes = tag.startsWith("<style") ? tag.match(/data-v-[\da-f]{8}/g) : /[?&]scoped=([\da-f]{8})\b/.exec(tag)?.slice(1).map(id => `data-v-${id}`);
        return scopes ? [{ tag, scopes }] : [];
      });

    html.body = html.body.map(fragment => fragment.replace(scopeMarker, (_, names: string) => {
      const scopes = new Set(names.split(" "));
      return styles.filter(style => style.scopes.some(scope => scopes.has(scope)))
        .map(style => style.tag).join("") + '<style data-example-styles></style>';
    }));
  });
}) satisfies RendererPlugin;
