import { addServerTemplate, addTemplate, addTypeTemplate, defineNuxtModule, updateTemplates } from "nuxt/kit";
import { publicApiPath, publicApiSlug, type DocumentedApiMember, type PublicApiDetail } from "../app/data/public-api.ts";
import { documentPublicApi } from "./public-api-documentation.ts";
import { createPublicApiFormatter } from "./public-component-api.ts";
import { createPublicApiProject } from "./public-api-project.ts";

const prefix = "docs-public-api";
const groups = [..."abcdefghijklmnopqrstuvwxyz", "other"];
type Snapshot = ReturnType<ReturnType<typeof createPublicApiProject>["read"]>;

function documentSnapshot(snapshot: Snapshot, dev: boolean) {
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
  setup(_, nuxt) {
    const project = createPublicApiProject();
    let snapshot: ReturnType<typeof documentSnapshot> | undefined;
    if (nuxt.options.dev) {
      const watch = project.watch(next => {
        const initialized = Boolean(snapshot);
        snapshot = documentSnapshot(next, true);
        if (initialized) {
          void nuxt.runWithContext(() => updateTemplates({ filter: template => template.filename?.startsWith(prefix) ?? false }))
            .catch(error => console.warn("[docs] Could not update the public API templates.", error));
        }
      });
      nuxt.hook("close", () => watch.close());
    } else {
      snapshot = documentSnapshot(project.read(), false);
    }
    if (!snapshot) throw new Error("Could not initialize the UI type project for the API documentation.");

    const entries = () => [...snapshot!.references.values()].sort((a, b) => a.item.name.localeCompare(b.item.name, "en"));
    const declarations = (): { key: string; group: string; detail: PublicApiDetail<DocumentedApiMember> }[] => [
      ...entries().map(({ item, detail }) => ({ key: item.slug, group: groupOf(item.slug), detail })),
      ...[...snapshot!.types.values()].flatMap(({ item, detail }) => detail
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
      const types = Object.fromEntries([...snapshot!.types].map(([key, { item }]) => [key, item]));
      const loaders = groups.map(group => `const ${group} = () => import("#build/${prefix}-${group}.mjs")`);
      const load = declarations().map(({ key, group }) => {
        const id = JSON.stringify(key);
        return `${id}: () => ${group}().then(module => module.default[${id}])`;
      });
      return `${loaders.join("\n")}\nexport const items = ${JSON.stringify(items)}\nexport const componentEvents = ${JSON.stringify(componentEvents)}\nexport const types = ${JSON.stringify(types)}\nexport const load = {${load.join(",")}}`;
    } });
    addTypeTemplate({ filename: `${prefix}.d.ts`, getContents: () => `
import type { DocumentedApiMember, PublicApiDetail, PublicApiItem, PublicApiTypeReference } from "~/data/public-api";
export const items: readonly PublicApiItem[];
export const componentEvents: readonly { readonly name: string; readonly slug: string; readonly names: readonly string[] }[];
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
