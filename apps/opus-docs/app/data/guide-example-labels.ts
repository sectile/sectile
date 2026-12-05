import { catalogGuides } from "./catalog-guides";
import { standaloneExampleTitles } from "./standalone-references";
import { layoutExampleById } from "./layout-examples";

function exampleTitle(slug: string, id: string) {
  const guide = catalogGuides[slug];
  if (guide) return id === "basic-example" ? guide.title : guide.examples?.find(example => example.id === id)?.title;
  const layout = layoutExampleById.get(id);
  return layout?.layout === slug ? layout.title : standaloneExampleTitles[slug]?.[id];
}

export function guideExampleLink(slug: string, reference: string) {
  const [guideOrID = "", remoteID] = reference.split("#", 2);
  const guide = remoteID === undefined ? slug : guideOrID;
  const id = remoteID ?? guideOrID;
  const title = exampleTitle(guide, id);
  return {
    to: { path: `/components/${guide}`, hash: `#${id}` },
    label: title ? `${title} 예제` : "예제 보기",
  };
}
