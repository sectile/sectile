import { catalogNavigation } from "./catalog-navigation.ts";

export const docsSections = [
  { id: "start", title: "시작하기", path: "/", description: "설치와 프레임워크 연동" },
  { id: "design", title: "디자인 시스템", path: "/design-system", description: "색상, 타이포그래피, 토큰" },
  { id: "layouts", title: "레이아웃", path: "/layouts", description: "Dashboard와 Workspace" },
  { id: "components", title: "컴포넌트", path: "/components", description: "사용법과 예제" },
  { id: "api", title: "API 레퍼런스", path: "/api", description: "공개 타입과 시그니처" },
] as const;

export const layoutSlugs = ["dashboard", "workspace"] as const;
export const renderlessSlugs = ["in-view", "copy-to-clipboard", "async-action", "fullscreen", "media-gesture", "infinite-scroll", "scroll-spy"] as const;
export const providerSlugs = ["app-provider", "host-provider", "theme-provider", "temporal-provider", "confirm-provider"] as const;
const separated = new Set<string>([...layoutSlugs, ...renderlessSlugs, ...providerSlugs]);

export const componentNavigation = [
  ...catalogNavigation.map(({ title, slugs }) => ({
    title: title === "레이아웃" ? "배치와 구조" : title,
    slugs: slugs.filter(slug => !separated.has(slug)),
  })),
  { title: "렌더리스", slugs: renderlessSlugs },
  { title: "Provider", slugs: providerSlugs },
].filter(group => group.slugs.length);

export const layoutNavigation = [{ title: "화면 구성", slugs: layoutSlugs }];

export function docsSection(path: string) {
  path = path.replace(/\/$/, "") || "/";
  const slug = path.startsWith("/components/") ? path.slice("/components/".length) : "";
  if (path === "/layouts" || layoutSlugs.some(layout => slug === layout)) return docsSections[2];
  if (path === "/components" || slug) return docsSections[3];
  if (path === "/api" || path.startsWith("/api/")) return docsSections[4];
  if (path === "/design-system") return docsSections[1];
  return docsSections[0];
}
