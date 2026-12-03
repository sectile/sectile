import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { addServerTemplate, addTemplate, addTypeTemplate, defineNuxtModule, updateTemplates } from "nuxt/kit";
import { publicApiManifestFile, publicApiPath, publicApiSlug, type DocumentedApiMember, type PublicApiDetail, type PublicApiManifest } from "../app/data/public-api.ts";
import { documentPublicApi } from "./public-api-documentation.ts";
import { createPublicApiFormatter } from "./public-component-api.ts";
import type { PublicApiSnapshot } from "./public-api-project.ts";
import { createPublicApiRefresh } from "./public-api-watch.ts";

const prefix = "docs-public-api";
const groups = [..."abcdefghijklmnopqrstuvwxyz", "other"];
const uiSource = fileURLToPath(new URL("../../../packages/ui/src/", import.meta.url)).replaceAll("\\", "/");

function documentSnapshot(snapshot: PublicApiSnapshot, dev: boolean) {
  const { references, issues } = documentPublicApi(snapshot.references);
  if (issues.length) {
    const message = `[docs] Public API documentation is incomplete:\n${issues.join("\n")}`;
    if (!dev) throw new Error(message);
    console.warn(message);
  }
  return { ...snapshot, references };
}

function groupOf(slug: string) {
  return /^[a-z]/.test(slug) ? slug[0]! : "other";
}

export default defineNuxtModule({
  meta: { name: "connextable-docs-public-api" },
  setup(_, nuxt) {
    let snapshot: ReturnType<typeof documentSnapshot> = { references: new Map(), types: new Map() };
    if (nuxt.options.dev) {
      let initialized = false;
      const refresh = createPublicApiRefresh(async next => {
        snapshot = documentSnapshot(next, true);
        if (initialized) {
          await nuxt.runWithContext(() => updateTemplates({ filter: template => template.filename?.startsWith(prefix) ?? false }));
        }
      });
      nuxt.hook("vite:serverCreated", (server, { isClient }) => {
        if (!isClient) return;
        server.watcher.add(uiSource);
        server.watcher.on("all", (_event, path) => {
          if (path.replaceAll("\\", "/").startsWith(uiSource)) refresh.schedule();
        });
      });
      nuxt.hook("close", () => refresh.close());
      nuxt.hooks.hookOnce("app:templates", async () => {
        await refresh.ready;
        initialized = true;
      });
    } else {
      nuxt.hooks.hookOnce("app:templates", async () => {
        const { readPublicApiProject } = await import("./public-api-project.ts");
        snapshot = documentSnapshot(readPublicApiProject(), false);
      });
    }

    const entries = () => [...snapshot.references.values()].sort((a, b) => a.item.name.localeCompare(b.item.name, "en"));
    const declarations = (): { key: string; group: string; detail: PublicApiDetail<DocumentedApiMember> }[] => [
      ...entries().map(({ item, detail }) => ({ key: item.slug, group: groupOf(item.slug), detail })),
      ...[...snapshot.types.values()].flatMap(({ item, detail }) => detail
        ? [{ key: item.key, group: groupOf(publicApiSlug(item.name)), detail }]
        : []),
    ];
    addTemplate({ filename: `${prefix}.js`, getContents() {
      const references = entries();
      const items = references.map(({ item }) => item);
      const componentEvents = references.flatMap(({ item, detail }) => {
        const names = detail.members?.map(member => member.name)
          .filter(name => name.startsWith("@") && name.includes(":") && !name.startsWith("@update:"));
        return names?.length ? [{ name: item.name, slug: item.slug, names }] : [];
      });
      const componentTransitions = references.flatMap(({ item, detail }) => detail.transitions?.length
        ? [{ name: item.name, slug: item.slug, names: detail.transitions.map(transition => transition.name) }]
        : []);
      const types = Object.fromEntries([...snapshot.types].map(([key, { item }]) => [key, item]));
      const loaders = groups.map(group => `const ${group} = () => import("#build/${prefix}-${group}.mjs")`);
      const load = declarations().map(({ key, group }) => {
        const id = JSON.stringify(key);
        return `${id}: () => ${group}().then(module => module.default[${id}])`;
      });
      return `${loaders.join("\n")}\nexport const items = ${JSON.stringify(items)}\nexport const componentEvents = ${JSON.stringify(componentEvents)}\nexport const componentTransitions = ${JSON.stringify(componentTransitions)}\nexport const types = ${JSON.stringify(types)}\nexport const load = {${load.join(",")}}`;
    } });
    addTypeTemplate({ filename: `${prefix}.d.ts`, getContents: () => `
import type { DocumentedApiMember, PublicApiDetail, PublicApiItem, PublicApiTypeReference } from "~/data/public-api";
export const items: readonly PublicApiItem[];
export const componentEvents: readonly { readonly name: string; readonly slug: string; readonly names: readonly string[] }[];
export const componentTransitions: typeof componentEvents;
export const types: Readonly<Record<string, PublicApiTypeReference>>;
export const load: Readonly<Partial<Record<string, () => Promise<PublicApiDetail<DocumentedApiMember>>>>>;
` });

    const formatDetail = createPublicApiFormatter();
    for (const group of groups) {
      addTemplate({ filename: `${prefix}-${group}.mjs`, async getContents() {
        const details = await Promise.all(declarations().filter(entry => entry.group === group).map(async ({ key, detail }) =>
          [key, await formatDetail(detail)] as const));
        return `export default ${JSON.stringify(Object.fromEntries(details))}`;
      } });
    }

    const paths = () => [...snapshot.references.keys()].map(publicApiPath);
    nuxt.hook("prerender:routes", ({ routes }) => {
      for (const path of paths()) routes.add(path);
    });
    nuxt.hook("nitro:init", nitro => {
      if (!nitro.options.static) return;
      nitro.hooks.hook("prerender:done", async ({ failedRoutes }) => {
        if (failedRoutes.length) return;
        const manifest: PublicApiManifest = {
          references: [...snapshot.references],
          types: [...snapshot.types],
        };
        await writeFile(join(nitro.options.output.dir, publicApiManifestFile), JSON.stringify(manifest));
      });
    });
    if (nuxt.options.dev) {
      const template = addTemplate({ filename: `${prefix}-paths.json`, write: true, getContents: () => JSON.stringify(paths()) });
      addServerTemplate({ filename: "virtual:public-api-paths", getContents: () => `import { readFileSync } from "node:fs";
export default () => JSON.parse(readFileSync(${JSON.stringify(template.dst)}, "utf8"));` });
    } else {
      addServerTemplate({ filename: "virtual:public-api-paths", getContents: () => `export default () => ${JSON.stringify(paths())}` });
    }
  },
});
