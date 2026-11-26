import { addServerTemplate, addTemplate, addTypeTemplate, defineNuxtModule, updateTemplates } from "nuxt/kit";
import { publicApiPath } from "../app/data/public-api.ts";
import { createPublicApiFormatter } from "./public-component-api.ts";
import { createPublicApiProject } from "./public-api-project.ts";

const prefix = "docs-public-api";
const groups = [..."abcdefghijklmnopqrstuvwxyz", "other"];
type Snapshot = ReturnType<ReturnType<typeof createPublicApiProject>["read"]>;

function groupOf(slug: string) {
  return /^[a-z]/.test(slug) ? slug[0]! : "other";
}

export default defineNuxtModule({
  setup(_, nuxt) {
    const project = createPublicApiProject();
    let snapshot: Snapshot | undefined;
    if (nuxt.options.dev) {
      const watch = project.watch(next => {
        const initialized = Boolean(snapshot);
        snapshot = next;
        if (initialized) {
          void nuxt.runWithContext(() => updateTemplates({ filter: template => template.filename?.startsWith(prefix) ?? false }))
            .catch(error => console.warn("[docs] Could not update the public API templates.", error));
        }
      });
      nuxt.hook("close", () => watch.close());
    } else {
      snapshot = project.read();
    }
    if (!snapshot) throw new Error("Could not initialize the UI type project for the API documentation.");

    const entries = () => [...snapshot!.references.values()].sort((a, b) => a.item.name.localeCompare(b.item.name, "en"));
    addTemplate({ filename: `${prefix}.js`, getContents() {
      const items = entries().map(({ item }) => item);
      const loaders = groups.map(group => `const ${group} = () => import("#build/${prefix}-${group}.mjs")`);
      const load = items.map(({ slug }) => {
        const key = JSON.stringify(slug);
        return `${key}: () => ${groupOf(slug)}().then(module => module.default[${key}])`;
      });
      return `${loaders.join("\n")}\nexport const items = ${JSON.stringify(items)}\nexport const load = {${load.join(",")}}`;
    } });
    addTypeTemplate({ filename: `${prefix}.d.ts`, getContents: () => `
import type { PublicApiDetail, PublicApiItem } from "~/data/public-api";
export const items: readonly PublicApiItem[];
export const load: Readonly<Partial<Record<string, () => Promise<PublicApiDetail>>>>;
` });

    const formatDetail = createPublicApiFormatter();
    for (const group of groups) {
      addTemplate({ filename: `${prefix}-${group}.mjs`, async getContents() {
        const details = await Promise.all(entries().filter(({ item }) => groupOf(item.slug) === group).map(async ({ item, detail }) =>
          [item.slug, await formatDetail(item.name, detail)] as const));
        return `export default ${JSON.stringify(Object.fromEntries(details))}`;
      } });
    }

    const paths = () => JSON.stringify([...snapshot!.references.keys()].map(publicApiPath));
    if (nuxt.options.dev) {
      const template = addTemplate({ filename: `${prefix}-paths.json`, write: true, getContents: paths });
      addServerTemplate({ filename: "virtual:public-api-paths", getContents: () => `import { readFileSync } from "node:fs";
export default () => JSON.parse(readFileSync(${JSON.stringify(template.dst)}, "utf8"));` });
    } else {
      addServerTemplate({ filename: "virtual:public-api-paths", getContents: () => `export default () => ${paths()}` });
    }
  },
});
