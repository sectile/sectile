import { catalogNavigation } from "./catalog-navigation.ts";

const startSection = { id: "start", title: "시작하기", path: "/", description: "설치와 사용, 프레임워크 연동" } as const;

export const docsSections = [
  startSection,
  { id: "design", title: "디자인 시스템", path: "/design-system", description: "색상, 타이포그래피, 토큰" },
  { id: "components", title: "컴포넌트", path: "/components", description: "사용법과 예제" },
  { id: "layouts", title: "레이아웃", path: "/layouts", description: "Dashboard와 Workspace" },
  { id: "showcase", title: "쇼케이스", path: "/showcase", description: "실제 업무 흐름을 체험하는 샘플 앱" },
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
  const normalizedPath = path.replace(/\/$/, "") || "/";
  const sectionPath = layoutSlugs.some(slug => normalizedPath === `/components/${slug}`) ? "/layouts" : normalizedPath;
  return docsSections.find(({ path: root }) => sectionPath === root || sectionPath.startsWith(`${root}/`)) ?? startSection;
}
