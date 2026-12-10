import { catalogGuides } from "./catalog-guides";
import type { ExampleLink } from "./catalog-reference";
import { standaloneExampleTitles } from "./standalone-references";
import { layoutExampleById } from "./layout-examples";

function exampleTitle(slug: string, id: string) {
  const guide = catalogGuides[slug];
  if (guide) return id === "basic-example" ? guide.title : guide.examples?.find(example => example.id === id)?.title;
  const layout = layoutExampleById.get(id);
  return layout?.layout === slug ? layout.title : standaloneExampleTitles[slug]?.[id];
}

export function guideExampleLink(slug: string, reference: string): ExampleLink {
  const [guideOrID = "", remoteID] = reference.split("#", 2);
  const guide = remoteID === undefined ? slug : guideOrID;
  const id = remoteID ?? guideOrID;
  const title = exampleTitle(guide, id);
  return {
    to: { path: `/components/${guide}`, hash: `#${id}` },
    label: title ? `${title} 예제` : "예제 보기",
  };
}

// Pages resolve labels before rendering because the titles come from every guide.
export function withExampleLinks<Row extends { example?: string }>(slug: string, rows: readonly Row[]) {
  return rows.map(row => row.example ? { ...row, exampleLink: guideExampleLink(slug, row.example) } : row);
}
