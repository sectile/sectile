import { readdir, readFile, stat } from "node:fs/promises";
import { catalog } from "../app/data/catalog.ts";
import { arrangeCatalogExamples } from "../app/data/catalog-example-sections.ts";
import { catalogExampleSourcePath } from "../app/data/catalog-example-paths.ts";
import { catalogGuides, catalogPrimaryPreview } from "../app/data/catalog-guides.ts";
import { catalogNavigation, relatedComponents } from "../app/data/catalog-navigation.ts";
import { componentNavigation, docsPagePaths, docsSection, docsSections, docsTopicNavigation, docsTopicPages, layoutNavigation } from "../app/data/docs-navigation.ts";
import { componentGuidePreviewFraming } from "../app/data/guide-preview-framing.ts";
import { layoutExamples } from "../app/data/layout-examples.ts";
import { bunnyExcerpt, flowering } from "../app/data/lightbox-media.ts";
import { apiGroups, publicApiManifestFile, publicApiPath, publicApiSlug, type PublicApiDetail, type PublicApiItem, type PublicApiManifest } from "../app/data/public-api.ts";
import { showcaseApps } from "../app/data/showcase-apps.ts";
import { navigationStylesMatch } from "./docs-interaction-styles.ts";

const buildDirectory = new URL("../.output/", import.meta.url);
const publicDirectory = new URL("public/", buildDirectory);
const origin = new URL("https://docs.invalid");
const outputFiles = await readdir(publicDirectory).catch(() => {
  throw new Error("Static documentation is missing. Run pnpm build and pnpm check:references in apps/opus-docs.");
});
const manifestSource = await readFile(new URL(publicApiManifestFile, buildDirectory), "utf8").catch(() => {
  throw new Error("The static documentation API manifest is missing. Run pnpm build and pnpm check:references in apps/opus-docs.");
});
const manifest: PublicApiManifest = JSON.parse(manifestSource);
const publicApi = { references: new Map(manifest.references), types: new Map(manifest.types) };
if (!publicApi.references.size) throw new Error("The static documentation API manifest has no references.");
const componentPath = "/components/";
const mainSectionOrder = ["usage", "settings-and-behavior", "practical-examples", "examples", "composition-and-extension", "parts", "api"];
const routeFiles = await readdir(new URL("../app/pages/components/", import.meta.url));
const standalone = routeFiles.filter(file => file.endsWith(".vue") && file !== "index.vue" && !file.startsWith("[")).map(file => file.slice(0, -4));
const routes = new Set([...catalog.map(entry => entry.slug), ...standalone]);
const slugs = catalogNavigation.flatMap(group => [...group.slugs]);
const entries = new Map(catalog.map(entry => [entry.slug, entry]));
const standalonePages = new Map(await Promise.all(standalone.map(async slug => {
  const source = await readFile(new URL(`../app/pages/components/${slug}.vue`, import.meta.url), "utf8");
  const title = /definePageMeta\(\s*\{\s*title:\s*(["'])([A-Z]\w+)\1/.exec(source)?.[2];
  if (!title) throw new Error(`Missing component title for ${slug}`);
  return [slug, { title, visualStates: !/\bvisualStates:\s*false\b/.test(source) }] as const;
})));
const componentPages = new Set([...catalog.map(entry => entry.title), ...Array.from(standalonePages.values(), page => page.title)]);
const failures: string[] = [];
if (outputFiles.includes("_worker.js")) failures.push("Static documentation contains a Pages Worker");
for (const { item, detail } of [...publicApi.references.values(), ...publicApi.types.values()]) {
  if (!detail) continue;
  const members = [...detail.members ?? [], ...detail.transitions ?? [], ...detail.methods ?? []];
  const relatedTypes = [...detail.relatedTypes ?? [], ...members.flatMap(member => member.relatedTypes ?? [])];
  for (const key of relatedTypes) {
    const type = publicApi.types.get(key);
    if (!type || !(type.detail?.declaration || (type.item.slug && publicApi.references.has(type.item.slug)))) {
      failures.push(`${item.name} links to a missing type declaration`);
    }
  }
}
const navigationSlugs = new Set<string>(slugs);
if (navigationSlugs.size !== slugs.length) failures.push("Duplicate sidebar component route");
for (const slug of routes) if (!navigationSlugs.has(slug)) failures.push(`Sidebar omits ${slug}`);
for (const slug of slugs) if (!routes.has(slug)) failures.push(`Sidebar references missing route ${slug}`);
for (const [slug, related] of Object.entries(relatedComponents)) {
  if (!routes.has(slug)) failures.push(`Related components are declared for missing page ${slug}`);
  for (const target of related) {
    if (!routes.has(target)) failures.push(`${slug} links to missing related component ${target}`);
  }
}

const exampleDirectory = new URL("../app/components/catalog/examples/", import.meta.url);
const exampleFiles = new Set((await readdir(exampleDirectory)).filter(file => file.endsWith(".vue")).map(file => file.slice(0, -4)));
const exampleIDs = new Set(Object.values(catalogGuides).flatMap(guide => [
  ...(guide.primaryExample ? [guide.primaryExample] : []), ...(guide.examples?.map(example => example.id) ?? []),
]));
for (const id of exampleFiles) if (!exampleIDs.has(id)) failures.push(`Unlisted example file ${id}.vue`);
for (const id of exampleIDs) if (!exampleFiles.has(id)) failures.push(`Missing example file ${id}.vue`);

const sourceExamples = new Map<string, string>();
for (const { slug } of catalog) {
  const guide = catalogGuides[slug];
  const basic = { id: "basic-example", sourceFile: guide?.sourceFile, preview: catalogPrimaryPreview(slug, guide) };
  const detailed = (guide?.examples ?? []).map(example => ({ ...example, preview: `examples/${example.id}.vue` }));
  for (const { id, preview, sourceFile } of [basic, ...detailed]) {
    const source = catalogExampleSourcePath(preview, sourceFile);
    const example = `${slug}#${id}`;
    const registered = sourceExamples.get(source);
    if (registered) failures.push(`Example source ${source} is registered for ${registered} and ${example}`);
    else sourceExamples.set(source, example);
  }
}

let checkedExamples = 0;
let checkedParts = 0;
let checkedInitialExamples = 0;
let checkedInitialVisualStates = 0;
let checkedGuidePreviews = 0;
let checkedDetailedExamples = 0;
let checkedDeclaredMembers = 0;
const componentOrder = componentNavigation.flatMap(group => [...group.slugs]);
const componentBatchOrder = componentOrder.filter(slug => componentGuidePreviewFraming(slug) !== "chart");
const layoutOrder = layoutNavigation.flatMap(group => [...group.slugs]);

function hasDescriptionText(html: string) {
  return html.replace(/<!--[\s\S]*?-->|<[^>]+>/g, "").trim().length > 0;
}

function exportedFile(path: string) {
  return new URL(`.${path}`, publicDirectory);
}

function readPage(path: string) {
  return readFile(exportedFile(path === "/" ? "/index.html" : `${path}.html`), "utf8");
}

const exampleHeadings = new Map<string, Map<string, string>>();

async function checkExampleLinks(path: string, html: string) {
  for (const [, tag = "", content = ""] of html.matchAll(/(<a\b[^>]*\bdata-guide-example-link\b[^>]*>)([\s\S]*?)<\/a>/g)) {
    const href = /\shref="([^"]+)"/.exec(tag)?.[1];
    if (!href) throw new Error("example link has no href");
    const target = new URL(href, new URL(path, origin));
    if (target.origin !== origin.origin || !target.pathname.startsWith(componentPath)
      || !routes.has(target.pathname.slice(componentPath.length)) || !target.hash) throw new Error(`invalid example link ${href}`);
    const id = decodeURIComponent(target.hash.slice(1));
    let titles = exampleHeadings.get(target.pathname);
    if (!titles) {
      const page = target.pathname === path ? html : (await readPage(target.pathname)).replace(shadowTemplate, "");
      titles = new Map([...page.matchAll(/<h[23]\b[^>]*\sid="([^"]+)"[^>]*>([^<]*)<\/h[23]>/g)]
        .map(([, heading, title]) => [heading!, title!.trim()]));
      exampleHeadings.set(target.pathname, titles);
    }
    const title = titles.get(id);
    const label = content.replace(/<!--[\s\S]*?-->|<[^>]+>/g, "").trim();
    if (!title || label !== `${title} 예제`) {
      failures.push(`${path} example link ${href} has the label "${label}" for the heading "${title}"`);
    }
    checkedExamples++;
  }
}

function checkGuidePreviews(path: string, html: string, destinations: readonly string[]) {
  const cards = [...html.matchAll(/<article\b[^>]*\bclass="docs-guide-card"[^>]*>/g)];
  const previews = new Map<string, string>();
  for (const [index, card] of cards.entries()) {
    const markup = html.slice(card.index, cards[index + 1]?.index);
    const link = /<a\b(?=[^>]*\bdocs-guide-card__link\b)[^>]*\shref="([^"]+)"/.exec(markup);
    if (link?.[1]) previews.set(link[1], markup.slice(0, link.index));
  }
  for (const destination of destinations) {
    const preview = previews.get(destination) ?? "";
    const scene = /class="docs-guide-thumbnail__scene"[^>]*>(?:\s|<!--[\s\S]*?-->)*(?:<[a-zA-Z]|[^<\s])/.test(preview);
    if (!scene || preview.includes("미리 보기를 불러오지 못했습니다.")) {
      failures.push(`${path} ${destination} preview is missing from the initial HTML`);
    } else if (path === "/components" && componentGuidePreviewFraming(destination.slice(componentPath.length)) === "chart"
      && !/<canvas\b[^>]*\bdata-scope="chart"[^>]*>/.test(preview)) {
      failures.push(`${path} ${destination} preview has no Chart canvas in the initial HTML`);
    } else {
      checkedGuidePreviews++;
    }
  }
}

async function checkGuideIndexPayload(path: string, expected: readonly string[]) {
  const payload: unknown[] = JSON.parse(await readFile(exportedFile(`${path}/_payload.json`), "utf8"));
  const key = `docs-guide-thumbnails:${path.slice(1)}`;
  const data = payload.find(entry => entry && typeof entry === "object" && Object.hasOwn(entry, key)) as Record<string, number> | undefined;
  const batch = data && payload[data[key]!] as { previews: number } | undefined;
  const previews = batch && payload[batch.previews] as Record<string, number> | undefined;
  for (const slug of expected) {
    const html = previews && payload[previews[slug]!];
    if (typeof html !== "string" || !html.trim() || html.includes("미리 보기를 불러오지 못했습니다.")) {
      failures.push(`${path} navigation payload omits the ${slug} preview`);
    }
  }
}

async function checkGuideIndexThumbnails() {
  const directory = exportedFile("/__nuxt_island/");
  const files = (await readdir(directory)).filter(file => /^DocsGuideIndexThumbnail_.*\.json$/.test(file));
  if (files.length !== 2) {
    failures.push(`Guide indexes export ${files.length} thumbnail batches for two indexes`);
  }
  const batches = await Promise.all(files.map(async file => {
    const { html } = JSON.parse(await readFile(new URL(file, directory), "utf8")) as { html: string };
    return [...html.matchAll(/data-guide-thumbnail="([^"]+)"/g)].map(([, slug]) => slug).join(" ");
  }));
  for (const expected of [componentBatchOrder, layoutOrder]) {
    if (!batches.includes(expected.join(" "))) failures.push(`Guide index thumbnail batch omits previews for ${expected[0]}`);
  }
}

async function checkExportedFile(file: URL, context: string) {
  try {
    const info = await stat(file);
    if (info.isFile() && info.size > 0) return;
  } catch {
    // Report the missing file alongside the rest of the export errors.
  }
  failures.push(`${context} has no exported file at ${file.pathname}`);
}

async function checkStaticAssets() {
  const interactionStyles = await readFile(exportedFile("/_docs-interactions/styles.css"), "utf8");
  if (!navigationStylesMatch(await readPage("/"), interactionStyles)) {
    failures.push("The document shell and interaction stylesheet use different component builds");
  }

  const previewPaths = [
    ...layoutExamples.map(example => `/layout-preview/${example.id}.html`),
    ...showcaseApps.map(app => `/showcase/${app.id}.html`),
  ];
  for (const path of ["/404.html", "/robots.txt", ...previewPaths]) {
    await checkExportedFile(exportedFile(path), path);
  }

  // A build with a site URL announces its sitemap in robots.txt; a build without one has neither.
  const robots = await readFile(exportedFile("/robots.txt"), "utf8").catch(() => "");
  const sitemapFile = exportedFile("/sitemap.xml");
  if (/^Sitemap: /m.test(robots)) {
    await checkExportedFile(sitemapFile, "/sitemap.xml");
    const sitemap = await readFile(sitemapFile, "utf8").catch(() => "");
    const indexed = new Set([...sitemap.matchAll(/<loc>(https?:\/\/[^<]+)<\/loc>/g)]
      .map(([, url]) => new URL(url!).pathname));
    for (const path of [...docsPagePaths, ...[...publicApi.references.keys()].map(publicApiPath)]) {
      if (!indexed.has(path)) failures.push(`Sitemap omits ${path}`);
    }
  } else if (await stat(sitemapFile).then(() => true, () => false)) {
    failures.push("/sitemap.xml exists although robots.txt announces no sitemap");
  }

  for (const item of [flowering, bunnyExcerpt]) {
    for (const { src } of [...item.sources, ...item.tracks ?? []]) {
      const file = exportedFile(src);
      await checkExportedFile(file, item.id);
      if (!src.endsWith(".m3u8")) continue;
      const playlist = await readFile(file, "utf8").catch(() => "");
      const segments = playlist.split(/\r?\n/).filter(line => line && !line.startsWith("#"));
      const init = /#EXT-X-MAP:URI="([^"]+)"/.exec(playlist)?.[1];
      if (!init || !segments.length || !playlist.includes("#EXT-X-ENDLIST")) failures.push(`${src} has no complete HLS playlist`);
      for (const resource of init ? [init, ...segments] : segments) {
        await checkExportedFile(new URL(resource, file), src);
      }
    }
  }
}

function checkDocumentShell(path: string, html: string) {
  if (!/<button\b[^>]*\saria-controls="docs-section-sidebar"/.test(html) || !html.includes('id="docs-section-sidebar"')) {
    failures.push(`${path} has no initial sidebar toggle with a navigation target`);
  }

  const headings = [...html.matchAll(/<h[1-6]\b(?=[^>]*\bdata-playground-heading\b)[^>]*\sid="([^"]+)"/g)]
    .map(([, id]) => id);
  if (!headings.length) return;
  const outline = /<nav\b([^>]*\saria-label="이 페이지"[^>]*)>([\s\S]*?)<\/nav>/.exec(html);
  const links = [...(outline?.[2] ?? "").matchAll(/<a\b[^>]*\shref="#([^"]+)"/g)].map(([, id]) => id);
  if (!outline || outline[1]?.includes("data-playground-outline-empty") || links.length !== headings.length
    || headings.some((id, index) => links[index] !== id)) {
    failures.push(`${path} has no initial outline matching its document headings`);
  }

  const headingIDs = new Set(headings);
  const page = new URL(path, origin);
  const article = /<article\b[^>]*\bclass="playground-document__content"[^>]*>([\s\S]*)<\/article>/.exec(html)?.[1] ?? "";
  for (const [, content = ""] of article.matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/g)) {
    for (const [, href = ""] of content.matchAll(/<a\b[^>]*\shref="([^"]*#[^"]+)"/g)) {
      const target = new URL(href, page);
      const id = decodeURIComponent(target.hash.slice(1));
      if (target.origin === page.origin && target.pathname === page.pathname && headingIDs.has(id)) {
        failures.push(`${path} repeats #${id} in an in-body navigation list`);
      }
    }
  }
}

async function checkInitialStyles(path: string, html: string) {
  const head = html.split("</head>", 1)[0] ?? "";
  const pageURL = new URL(path, origin);
  const stylesheets = [...head.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)]
    .flatMap(([tag]) => {
      const href = /\shref="([^"]+)"/.exec(tag)?.[1];
      return href ? [new URL(href.replaceAll("&amp;", "&"), pageURL)] : [];
    })
    .filter(url => url.origin === pageURL.origin);
  if (!stylesheets.length && !/<style\b/.test(head)) failures.push(`${path} has no initial styles`);
  await Promise.all(stylesheets.map(url => checkExportedFile(exportedFile(url.pathname), `${path} stylesheet`)));
}

const shadowTemplate = /<template\b[^>]*\bshadowrootmode="open"[^>]*>[\s\S]*?<\/template>/g;

function checkInitialVisualStates(path: string, html: string, samples: string[], enabled: boolean) {
  const section = /<section\b[^>]*\sdata-visual-states="static"[^>]*>([\s\S]*?)<\/section>/.exec(html)?.[1];
  if (html.includes('data-visual-states="pending"')) {
    failures.push(`${path} has an unresolved interaction comparison`);
  }
  if ((!enabled || path === "/components/grid") && section) {
    failures.push(`${path} unexpectedly has an interaction comparison`);
  }
  if (!section) {
    if (html.includes('id="visual-states"') || html.includes('href="#visual-states"')) {
      failures.push(`${path} links to an absent interaction comparison`);
    }
    if (["/components/number-field", "/components/menu", "/components/virtual-list"].includes(path)) {
      failures.push(`${path} is missing its interaction comparison or keyboard guidance`);
    }
    return false;
  }
  if (section.includes("키보드 스크롤") && section.includes("<kbd>방향키</kbd>")) {
    return true;
  }
  if (path === "/components/virtual-list") failures.push(`${path} has no keyboard scrolling guidance`);
  const states = [...section.matchAll(/\sdata-interaction="([^"]+)"/g)].map(([, state]) => state);
  if (states[0] !== "default" || new Set(states).size < 2 || states.length !== samples.length || samples.some(markup =>
    !/<[a-z][^>]*\sdata-interaction-specimen=""/.test(markup) || !markup.includes('href="/_docs-interactions/styles.css"')
  )) {
    failures.push(`${path} has an incomplete initial interaction sample`);
  } else {
    checkedInitialVisualStates++;
  }
  if (path === "/components/number-field" && (states.join(" ") !== "default hover active focus"
    || samples.some(markup => !/<input\b[^>]*\svalue="12\.5"/.test(markup))
    || !samples[1]?.includes("pg-hover") || !samples[2]?.includes("pg-active") || !samples[3]?.includes("pg-focus-visible"))) {
    failures.push(`${path} omits the styled NumberField states from its initial HTML`);
  }
  if (path === "/components/menu" && (states.join(" ") !== "default hover active focus"
    || samples.some(markup => !markup.includes('role="menu"') || !markup.includes('role="menuitem"'))
    || !samples[1]?.includes("pg-hover") || !samples[2]?.includes("pg-active")
    || !samples[3]?.includes("pg-focus-visible") || !samples[3]?.includes('data-highlighted=""'))) {
    failures.push(`${path} omits the styled Menu item states from its initial HTML`);
  }
  return true;
}

async function checkVisualStatePayload(path: string, hasSection: boolean) {
  const payload: unknown = JSON.parse(await readFile(exportedFile(`${path}/_payload.json`), "utf8"));
  const key = `guide-visual-states:${path}`;
  const record = Array.isArray(payload) && payload.find(entry => entry && typeof entry === "object" && Object.hasOwn(entry, key));
  const snapshot = record && Array.isArray(payload) ? payload[record[key]] : undefined;
  if (hasSection ? !snapshot || typeof snapshot !== "object" : snapshot !== null) {
    failures.push(`${path} has an interaction snapshot that does not match its exported section`);
  }
}

async function check(slug: string) {
  const path = `${componentPath}${slug}`;
  try {
    const exported = await readPage(path);
    if (/<wireframeplaceholder\b/i.test(exported)) {
      failures.push(`${path} contains an unresolved WireframePlaceholder in the exported preview`);
    }
    const entry = entries.get(slug);
    const standalonePage = standalonePages.get(slug);
    const html = exported.replace(shadowTemplate, "");
    const samples = (exported.match(shadowTemplate) ?? []).filter(markup => markup.includes("data-interaction-specimen"));
    const visualStates = entry?.visualStates !== false && standalonePage?.visualStates !== false;
    const hasVisualSection = checkInitialVisualStates(path, html, samples, visualStates);
    if (visualStates) await checkVisualStatePayload(path, hasVisualSection);
    checkDocumentShell(path, html);
    if (slug === "number-field") await checkInitialStyles(path, html);
    const layouts = layoutExamples.filter(example => example.layout === slug);
    if (layouts.length) checkGuidePreviews(path, html, layouts.map(example => `/layout-preview/${example.id}`));
    const ids = new Map<string, number>();
    for (const [, id] of html.matchAll(/\sid="([^"]+)"/g)) ids.set(id!, (ids.get(id!) ?? 0) + 1);

    const sidebarLinks = [...html.matchAll(/<a\s[^>]*\bplayground-sidebar-link\b[^>]*>/g)]
      .flatMap(([tag]) => {
        const match = /\shref="([^"#]+)(?:#([^"]+))?"/.exec(tag);
        return match ? [match] : [];
      });
    if (slug === componentOrder[0] || slug === layoutOrder[0]) {
      const sidebarSlugs = sidebarLinks.flatMap(([, href, hash]) => href?.startsWith(componentPath) && !hash ? [href.slice(componentPath.length)] : []);
      const expected = slug === layoutOrder[0] ? layoutOrder : componentOrder;
      if (sidebarSlugs.join(" ") !== expected.join(" ")) failures.push(`${path} rendered sidebar order differs from its guide index`);
    }
    const relatedNavigation = /<nav\b[^>]*\bclass="playground-related"[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1] ?? "";
    const relatedLinks = [...relatedNavigation.matchAll(/<a\b[^>]*\shref="([^"]+)"/g)].map(([, href]) => href);
    const expectedRelated = (relatedComponents[slug] ?? []).map(target => `${componentPath}${target}`);
    if (relatedLinks.join(" ") !== expectedRelated.join(" ")) failures.push(`${path} rendered related links differ from the catalog`);

    function expectAnchor(id: string, context: string) {
      if (ids.get(id) !== 1) failures.push(`${path} ${context} #${id} (${ids.get(id) ?? 0} targets)`);
    }

    expectAnchor("api", "API section");
    for (const [id, count] of ids) {
      if (count > 1) failures.push(`${path} duplicate document id #${id} (${count} targets)`);
    }

    const headings = [...html.matchAll(/<h([1-6])\b(?=[^>]*\bdata-playground-heading\b)[^>]*\sid="([^"]+)"/g)]
      .map(([, level, id]) => ({ id: id!, level: Number(level) }));
    for (const { id, level } of headings) {
      if (level !== 2 && level !== 3) failures.push(`${path} document heading #${id} uses h${level} instead of h2 or h3`);
    }

    const guide = catalogGuides[slug];
    const exampleSections = arrangeCatalogExamples(guide?.examples ?? [], guide?.sections);
    const sectionOrder = guide?.sections?.some(section => section.heading)
      ? ["usage", ...exampleSections.map(section => section.id), "parts", "api"]
      : mainSectionOrder;
    const sections = headings.filter(heading => heading.level === 2).map(heading => heading.id);
    const mainSections = sections.filter(id => sectionOrder.includes(id));
    if (sections[0] !== "usage" || sections.at(-1) !== "api"
      || mainSections.join(" ") !== sectionOrder.filter(id => mainSections.includes(id)).join(" ")) {
      failures.push(`${path} top-level sections do not follow the catalog order`);
    }

    const [firstToggle, ...otherExampleToggles] = html.matchAll(/<button\s[^>]*\bplayground-example__toggle\b[^>]*>/g);
    const renderedExampleControls = new Set(otherExampleToggles.map(([tag]) => /\saria-controls="([^"]+)"/.exec(tag)?.[1]));
    if (guide) {
      const expected = [{ id: "usage", level: 2 }, { id: "basic-example", level: 3 }];
      if (hasVisualSection) expected.push({ id: "visual-states", level: 3 });
      for (const section of exampleSections) {
        expected.push({ id: section.id, level: 2 });
        expected.push(...section.examples.map(example => ({ id: example.id, level: 3 })));
        for (const { id } of section.examples) {
          if (renderedExampleControls.has(`${id}-source`)) checkedDetailedExamples++;
          else failures.push(`${path} lacks initial controls for example #${id}`);
        }
      }
      expected.push({ id: "api", level: 2 });
      let previousIndex = -1;
      for (const { id, level } of expected) {
        expectAnchor(id, "guide section");
        const index = headings.findIndex(heading => heading.id === id && heading.level === level);
        if (index <= previousIndex) failures.push(`${path} missing or out-of-order heading #${id}`);
        previousIndex = Math.max(previousIndex, index);
      }
    }

    const sourceID = firstToggle?.[0].match(/\saria-controls="([^"]+)"/)?.[1];
    if (!firstToggle?.[0].includes('aria-expanded="true"') || !sourceID) {
      failures.push(`${path} first example code is closed or missing`);
    } else {
      expectAnchor(sourceID, "first example source");
      const sourceStart = html.indexOf(`id="${sourceID}"`, firstToggle.index);
      const sectionEnd = html.indexOf("</section>", sourceStart);
      const code = /<pre\b[^>]*>([\s\S]*?)<\/pre>/.exec(html.slice(sourceStart, sectionEnd))?.[1];
      const source = code?.replace(/<[^>]*>/g, "").replace(/&(?:#x3c|#60|lt);/gi, "<");
      if (!source || !/<template\b/.test(source)) {
        failures.push(`${path} first example has no complete Vue source`);
      } else {
        checkedInitialExamples++;
      }
    }

    const reference = /<div class="playground-reference"[\s\S]*?(?=<\/article>)/.exec(html)?.[0];
    if (!reference) throw new Error("missing shared reference");
    const rootApi = publicApiPath(publicApiSlug(entry?.primaryApi ?? entry?.title ?? standalonePage!.title));
    expectAnchor("declared-api", "link to the full API");
    if (!reference.includes(`href="${rootApi}"`)) failures.push(`${path} omits its API link ${rootApi}`);
    const referenceTerms = reference.replaceAll(/<!--[\s\S]*?-->/g, "");
    for (const [, label = ""] of referenceTerms.matchAll(/<dt\b[^>]*>\s*<code[^>]*>([^<]+)<\/code>/g)) {
      if (label.includes(" / ")) failures.push(`${path} combines reference entries in "${label}"`);
    }
    for (const [, description] of reference.matchAll(/<dd[^>]*>\s*<p[^>]*>([\s\S]*?)<\/p>/g)) {
      if (!hasDescriptionText(description!)) failures.push(`${path} reference entry has no description`);
    }
    if (sidebarLinks.some(([, , hash]) => hash)) failures.push(`${path} guide sidebar lists in-page anchors`);
    if (ids.has("parts")) {
      expectAnchor("parts", "component parts section");
    }
    for (const part of entry?.parts ?? []) {
      if (componentPages.has(part)) failures.push(`${path} lists independent component ${part} as a part`);
      expectAnchor(part, "body reference");
      checkedParts++;
    }

    await checkExampleLinks(path, html);
  } catch (error) {
    failures.push(`${path} ${String(error)}`);
  }
}

async function checkApi(entry: { item: PublicApiItem; detail: PublicApiDetail }) {
  const { item, detail } = entry;
  const path = publicApiPath(item.slug);
  try {
    const html = await readPage(path);
    checkDocumentShell(path, html);
    await checkExampleLinks(path, html);
    const rendered = new Map([...html.matchAll(/data-api-name="([^"]+)"[^>]*>[\s\S]*?<\/dt><dd\b[^>]*>([\s\S]*?)<\/dd>/g)]
      .map(([, name, body]) => [name!, body!]));
    const codeSections = new Map([...html.matchAll(/<section\b[^>]*\baria-labelledby="(import|signature)"[^>]*>([\s\S]*?)<\/section>/g)]
      .map(([, id, section]) => [id!, section!]))
    const imports = codeSections.get("import")?.match(/<pre\b[^>]*>[\s\S]*?<\/pre>/g) ?? []
    if (imports.length !== 1 || !imports[0]?.includes("--shiki-light:")) failures.push(`${path} has no highlighted import`)
    const signature = codeSections.get("signature") ?? ""
    if (!detail.members && !signature) failures.push(`${path} has no public signature`)
    const declarationClosed = signature.includes('aria-expanded="false"') && signature.includes("전체 타입 선언")
    if (detail.signature) {
      const blocks = signature.match(/<pre\b[^>]*>[\s\S]*?<\/pre>/g) ?? []
      const code = blocks[0]?.replace(/<[^>]*>/g, "").trim()
      if (blocks.length !== 1 || !blocks[0]?.includes("--shiki-light:") || !code?.startsWith(`declare function ${item.name}`)) {
        failures.push(`${path} has no highlighted calling signature`)
      }
      if (declarationClosed) failures.push(`${path} adds a duplicate declaration control to its signature`)
    } else if ((detail.declaration || detail.type) && !declarationClosed && !/<pre\b[\s\S]*?--shiki-light:/.test(signature)) {
      failures.push(`${path} has no highlighted type or declaration control`)
    }
    if (/\b__VLS_/.test(signature)) failures.push(`${path} displays generated Vue declarations in the signature overview`)
    for (const { name } of [...detail.members ?? [], ...detail.methods ?? []]) {
      const body = rendered.get(name);
      if (body === undefined) failures.push(`${path} omits ${name}`);
      else if (![...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].some(([, description]) => hasDescriptionText(description!))) {
        failures.push(`${path} has no description for ${name}`);
      }
      else checkedDeclaredMembers++;
    }
    const renderedTransitions = [...html.matchAll(/data-transition-name="([^"]+)"/g)].map(([, name]) => name);
    if (renderedTransitions.join(" ") !== (detail.transitions ?? []).map(member => member.name).join(" ")) {
      failures.push(`${path} has a different set of transitions than its declaration`);
    }
    const headings = [...html.matchAll(/<h2\b(?=[^>]*\bdata-playground-heading\b)[^>]*\sid="([^"]+)"/g)].map(([, id]) => id!);
    const order = ["import", "signature", "returned-components", "models", "props", "slots", "events", "transitions", "methods", "types"];
    if (headings.join(" ") !== order.filter(id => headings.includes(id)).join(" ")) failures.push(`${path} has out-of-order API sections`);
  } catch (error) {
    failures.push(`${path} ${String(error)}`);
  }
}

async function checkIndexes() {
  const paths = new Set([...docsSections, ...docsTopicPages].map(page => page.path));
  for (const path of paths) {
    const section = docsSection(path);
    const html = await readPage(path).catch(error => {
      failures.push(`${path} ${String(error)}`);
      return undefined;
    });
    if (html === undefined) {
      continue;
    }
    checkDocumentShell(path, html);
    const nav = /<nav\b[^>]*aria-label="문서 탐색"[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1] ?? "";
    let previous = -1;
    for (const { path: target } of docsSections) {
      const index = nav.indexOf(`href="${target}"`);
      if (index <= previous) failures.push(`${path} missing or out-of-order global link ${target}`);
      previous = Math.max(index, previous);
    }
    const topics = docsTopicNavigation[section.id]?.flatMap(group => group.items);
    if (topics?.length) {
      const topicNav = [...html.matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/g)]
        .map(([, content]) => content!)
        .find(content => topics.every(topic => content.includes(`href="${topic.path}"`)));
      if (!topicNav) failures.push(`${path} missing its topic navigation`);
    }
    if (section.id === "components" || section.id === "layouts") {
      const expected = section.id === "components" ? componentOrder : layoutOrder;
      const cards = [...html.matchAll(/<a\s[^>]*\bdocs-guide-card__link\b[^>]*>/g)]
        .map(([tag]) => /\shref="([^"]+)"/.exec(tag)?.[1]);
      if (cards.join(" ") !== expected.map(slug => `${componentPath}${slug}`).join(" ")) {
        failures.push(`${section.path} rendered cards differ from the guide index`);
      }
      checkGuidePreviews(path, html, expected.map(slug => `${componentPath}${slug}`));
      await checkGuideIndexPayload(path, section.id === "components" ? componentBatchOrder : layoutOrder);
    }
    if (section.id === "showcase") checkGuidePreviews(path, html, showcaseApps.map(app => `/showcase/${app.id}`));
    if (section.id === "api") {
      const headings = [...html.matchAll(/<h2\b(?=[^>]*\bdata-playground-heading\b)[^>]*\sid="([^"]+)"/g)].map(([, id]) => id);
      if (headings.join(" ") !== apiGroups.map(group => group.id).join(" ")) failures.push("API index has out-of-order groups");
      for (const { item } of publicApi.references.values()) {
        if (!html.includes(`href="${publicApiPath(item.slug)}"`)) failures.push(`API index omits ${item.name}`);
      }
    }
  }
}

await checkStaticAssets();
await checkExportedFile(exportedFile("/_docs-interactions/styles.css"), "initial interaction samples");
await checkGuideIndexThumbnails();
await checkIndexes();
for (let index = 0; index < slugs.length; index += 8) await Promise.all(slugs.slice(index, index + 8).map(check));
const apiEntries = [...publicApi.references.values()];
for (let index = 0; index < apiEntries.length; index += 8) await Promise.all(apiEntries.slice(index, index + 8).map(checkApi));

console.log(`${slugs.length} guides, ${checkedGuidePreviews} initial guide previews, ${apiEntries.length} public API pages, ${checkedInitialExamples} initially open Vue examples, ${checkedInitialVisualStates} initial interaction comparisons, ${checkedDetailedExamples} detailed examples, ${checkedParts} reference anchors, ${checkedExamples} example links, ${checkedDeclaredMembers} declaration members`);
if (failures.length) {
  console.error(failures.sort().join("\n"));
  process.exitCode = 1;
}
