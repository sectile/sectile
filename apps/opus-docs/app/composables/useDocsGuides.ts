import { catalog } from "~/data/catalog";
import { componentNavigation, layoutNavigation } from "~/data/docs-navigation";
import { referencePartGroups } from "~/data/catalog-reference";

type DocsGuide = {
  path: string;
  title: string;
  description?: string;
  parts: readonly string[];
};

export function useDocsGuides() {
  const entries = new Map<string, DocsGuide>();
  for (const { path, meta, aliasOf } of useRouter().getRoutes()) {
    if (aliasOf || !path.startsWith("/components/") || typeof meta.title !== "string") continue;
    entries.set(path.slice("/components/".length), {
      path,
      title: meta.title,
      description: typeof meta.description === "string" ? meta.description : undefined,
      parts: meta.componentParts ?? [],
    });
  }
  for (const { slug, title, description, parts } of catalog) {
    entries.set(slug, { path: `/components/${slug}`, title, description, parts: parts ?? [] });
  }

  function groups(navigation: readonly { title: string; slugs: readonly string[] }[]) {
    return navigation.map(({ title, slugs }) => ({
      title,
      items: slugs.map(slug => {
        const entry = entries.get(slug);
        if (!entry) throw new Error(`Missing guide: ${slug}`);
        return { ...entry, partGroups: referencePartGroups(entry.parts) };
      }),
    }));
  }

  return { entries, components: groups(componentNavigation), layouts: groups(layoutNavigation) };
}
