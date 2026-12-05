import { h } from "vue";
import { renderToString } from "vue/server-renderer";
import { PlaygroundOutlineLinks, usePlaygroundOutline, type PlaygroundOutlineHeading } from "~/utils/playground-outline";

const emptyLinks = /(<ul\b[^>]*\sdata-playground-outline-links(?=[\s=>])[^>]*>)<\/ul>/;
const entities: Readonly<Record<string, string>> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };

function decode(text: string) {
  return text.replace(/&(?:amp|lt|gt|quot|#39);/g, entity => entities[entity]!);
}

function readHeadings(html: string): PlaygroundOutlineHeading[] {
  const headings: PlaygroundOutlineHeading[] = [];
  for (const [, level, attributes, content] of html.matchAll(/<h([1-6])([^>]*\sdata-playground-heading(?=[\s=>])[^>]*)>([\s\S]*?)<\/h\1>/g)) {
    if (/\sdata-playground-heading="example"/.test(attributes!)) continue;
    const id = /\sid="([^"]+)"/.exec(attributes!)?.[1];
    if (id) headings.push({
      id: decode(id),
      text: decode(content!.replace(/<!--[\s\S]*?-->|<[^>]+>/g, "")).trim(),
      level: Number(level),
    });
  }
  return headings;
}

export default defineNuxtPlugin(nuxtApp => {
  const outline = usePlaygroundOutline();
  nuxtApp.hook("app:rendered", async ({ renderResult }) => {
    const initial = outline.value;
    if (!initial || !renderResult || !emptyLinks.test(renderResult.html)) return;
    const headings = readHeadings(renderResult.html);
    if (!headings.length) return;

    // Use the rendered headings for the first HTML response and the matching hydration payload.
    const links = await renderToString(h(PlaygroundOutlineLinks, { headings }));
    const children = links.slice(links.indexOf(">") + 1, -"</ul>".length);
    outline.value = { ...initial, headings };
    renderResult.html = renderResult.html.replace(emptyLinks, (_, opening: string) => `${opening}${children}</ul>`)
      .replace(/ data-playground-outline-empty(?:="")?(?=[\s>])/, "");
  });
});
