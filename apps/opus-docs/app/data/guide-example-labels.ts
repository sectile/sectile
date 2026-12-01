import { standaloneExampleTitles } from "virtual:catalog-reference-examples";
import { catalogGuides } from "./catalog-guides";
import { layoutExampleById } from "./layout-examples";

function exampleTitle(slug: string, id: string) {
  const guide = catalogGuides[slug];
  if (guide) return id === "basic-example" ? guide.title : guide.examples?.find(example => example.id === id)?.title;
  const layout = layoutExampleById.get(id);
  return layout?.layout === slug ? layout.title : standaloneExampleTitles[slug]?.[id];
}

export function guideExampleLabel(slug: string, id: string) {
  const title = exampleTitle(slug, id);
  return title ? `${title} 예제` : "예제 보기";
}
