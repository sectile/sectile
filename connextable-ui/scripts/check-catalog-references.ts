import { readdir, readFile } from "node:fs/promises";
import { catalog } from "../apps/docs/app/data/catalog.ts";
import { arrangeCatalogExamples } from "../apps/docs/app/data/catalog-example-sections.ts";
import { catalogGuides } from "../apps/docs/app/data/catalog-guides.ts";
import { catalogNavigation, relatedComponents } from "../apps/docs/app/data/catalog-navigation.ts";
import { readPublicComponentApi } from "../apps/docs/build/public-component-api.ts";

const docsURL = process.argv[2] ?? process.env.DOCS_URL;
if (!docsURL) throw new Error("Pass the docs URL as the first argument or set DOCS_URL");
const origin = new URL(docsURL);
const componentPath = "/components/";
const mainSectionOrder = ["usage", "settings-and-behavior", "practical-examples", "examples", "composition-and-extension", "parts", "api"];
const routeFiles = await readdir(new URL("../apps/docs/app/pages/components/", import.meta.url));
const standalone = routeFiles.filter(file => file.endsWith(".vue") && !file.startsWith("[")).map(file => file.slice(0, -4));
const routes = new Set([...catalog.map(entry => entry.slug), ...standalone]);
const slugs = catalogNavigation.flatMap(group => [...group.slugs]);
const entries = new Map(catalog.map(entry => [entry.slug, entry]));
const standaloneTitles = new Map(await Promise.all(standalone.map(async slug => {
  const source = await readFile(new URL(`../apps/docs/app/pages/components/${slug}.vue`, import.meta.url), "utf8");
  const title = /definePageMeta\(\s*\{\s*title:\s*"(UI\w+)"/.exec(source)?.[1];
  if (!title) throw new Error(`Missing component title for ${slug}`);
  return [slug, title] as const;
})));
const publicApi = readPublicComponentApi();
const componentPages = new Set([...catalog.map(entry => entry.title), ...standaloneTitles.values()]);
const failures: string[] = [];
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

const exampleDirectory = new URL("../apps/docs/app/components/catalog/examples/", import.meta.url);
const exampleFiles = new Set((await readdir(exampleDirectory)).filter(file => file.endsWith(".vue")).map(file => file.slice(0, -4)));
const exampleIDs = new Set(Object.values(catalogGuides).flatMap(guide => guide.examples?.map(example => example.id) ?? []));
for (const id of exampleFiles) if (!exampleIDs.has(id)) failures.push(`Unlisted example file ${id}.vue`);
for (const id of exampleIDs) if (!exampleFiles.has(id)) failures.push(`Missing example file ${id}.vue`);

let checkedExamples = 0;
let checkedParts = 0;
let checkedInitialExamples = 0;
let checkedDetailedExamples = 0;
let checkedDeclaredMembers = 0;

async function check(slug: string) {
  const path = `${componentPath}${slug}`;
  try {
    const response = await fetch(new URL(path, origin));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    const ids = new Map<string, number>();
    for (const [, id] of html.matchAll(/\sid="([^"]+)"/g)) ids.set(id!, (ids.get(id!) ?? 0) + 1);

    const sidebarLinks = [...html.matchAll(/<a\s[^>]*\bplayground-sidebar-link\b[^>]*>/g)]
      .flatMap(([tag]) => {
        const match = /\shref="([^"#]+)(?:#([^"]+))?"/.exec(tag);
        return match ? [match] : [];
      });
    if (slug === slugs[0]) {
      const sidebarSlugs = sidebarLinks.flatMap(([, href, hash]) => href?.startsWith(componentPath) && !hash ? [href.slice(componentPath.length)] : []);
      if (sidebarSlugs.join(" ") !== slugs.join(" ")) failures.push(`${path} rendered sidebar order differs from the catalog`);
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

    const sections = headings.filter(heading => heading.level === 2).map(heading => heading.id);
    const mainSections = sections.filter(id => mainSectionOrder.includes(id));
    if (sections[0] !== "usage" || sections.at(-1) !== "api"
      || mainSections.join(" ") !== mainSectionOrder.filter(id => mainSections.includes(id)).join(" ")) {
      failures.push(`${path} top-level sections do not follow the catalog order`);
    }

    const guide = catalogGuides[slug];
    if (guide) {
      const expected = [{ id: "usage", level: 2 }, { id: "basic-example", level: 3 }];
      for (const phase of arrangeCatalogExamples(guide.examples ?? [], guide.sections)) {
        expected.push({ id: phase.id, level: 2 });
        expected.push(...phase.examples.map(example => ({ id: example.id, level: 3 })));
        checkedDetailedExamples += phase.examples.length;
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

    const firstToggle = /<button\s[^>]*\bplayground-example__toggle\b[^>]*>/.exec(html);
    const sourceID = firstToggle?.[0].match(/\saria-controls="([^"]+)"/)?.[1];
    if (!firstToggle?.[0].includes('aria-expanded="true"') || !sourceID) {
      failures.push(`${path} first example code is closed or missing`);
    } else {
      expectAnchor(sourceID, "first example source");
      const sourceStart = html.indexOf(`id="${sourceID}"`, firstToggle.index);
      const sectionEnd = html.indexOf("</section>", sourceStart);
      const code = /<pre\b[^>]*>([\s\S]*?)<\/pre>/.exec(html.slice(sourceStart, sectionEnd))?.[1];
      const source = code?.replace(/<[^>]*>/g, "").replace(/&(?:#x3c|#60|lt);/gi, "<");
      if (!source || !/<script\b/.test(source) || !/<template\b/.test(source)) {
        failures.push(`${path} first example has no complete Vue source`);
      } else {
        checkedInitialExamples++;
      }
    }

    const reference = /<div class="playground-reference"[\s\S]*?(?=<\/article>)/.exec(html)?.[0];
    if (!reference) throw new Error("missing shared reference");
    const components = [...reference.matchAll(/data-api-component="([^"]+)"([\s\S]*?)(?=data-api-component=|<\/details>)/g)]
      .map(([, name, source]) => [name!, new Set([...source!.matchAll(/data-api-name="([^"]+)"/g)].map(([, member]) => member!))] as const);
    const renderedApi = new Map(components);
    const entry = entries.get(slug);
    const expectedApi = [entry?.title ?? standaloneTitles.get(slug)!, ...(entry?.parts ?? [])]
      .filter(name => !!publicApi[name]?.length);
    if (!renderedApi.size) failures.push(`${path} has no declaration API reference`);
    for (const name of new Set([...expectedApi, ...renderedApi.keys()])) {
      const members = publicApi[name] ?? [];
      const rendered = renderedApi.get(name);
      for (const { name: member } of members) {
        if (!rendered?.has(member)) failures.push(`${path} omits public API ${name} / ${member}`);
        else checkedDeclaredMembers++;
      }
    }
    for (const [, description] of reference.matchAll(/<dd[^>]*>\s*<p[^>]*>([\s\S]*?)<\/p>/g)) {
      if (!description?.trim()) failures.push(`${path} reference entry has no description`);
    }
    const parts = sidebarLinks.flatMap(([, href, hash]) => href === path && hash ? [decodeURIComponent(hash)] : []);
    for (const part of entries.get(slug)?.parts ?? []) {
      if (!parts.includes(part)) failures.push(`${path} sidebar omits #${part}`);
    }
    for (const part of parts) {
      if (componentPages.has(part)) failures.push(`${path} lists independent component ${part} as a part`);
      expectAnchor(part, "sidebar reference");
      checkedParts++;
    }

    for (const [tag] of html.matchAll(/<a\s[^>]*\bplayground-reference__example\b[^>]*>/g)) {
      const href = /\shref="([^"]+)"/.exec(tag)?.[1];
      if (!href) throw new Error("example link has no href");
      const target = new URL(href, new URL(path, origin));
      if (target.pathname !== path || !target.hash) throw new Error(`invalid example link ${href}`);
      expectAnchor(decodeURIComponent(target.hash.slice(1)), "example link");
      checkedExamples++;
    }
  } catch (error) {
    failures.push(`${path} ${String(error)}`);
  }
}

for (let index = 0; index < slugs.length; index += 8) await Promise.all(slugs.slice(index, index + 8).map(check));

console.log(`${slugs.length} pages in ${catalogNavigation.length} groups, ${checkedInitialExamples} initially open Vue examples, ${checkedDetailedExamples} detailed examples, ${checkedParts} reference anchors, ${checkedExamples} example links, ${checkedDeclaredMembers} declaration members`);
if (failures.length) {
  console.error(failures.sort().join("\n"));
  process.exitCode = 1;
}
