import type { DeclaredApiMember } from "./catalog-reference.ts";

export const apiGroups = [
  { id: "component", title: "UI 컴포넌트" },
  { id: "layout", title: "레이아웃" },
  { id: "renderless", title: "렌더리스" },
  { id: "composable", title: "Composables" },
  { id: "provider", title: "Provider" },
  { id: "primitive", title: "기반 도구" },
  { id: "utility", title: "팩토리와 유틸리티" },
  { id: "type", title: "타입" },
] as const;

export type ApiKind = (typeof apiGroups)[number]["id"];

export interface PublicApiItem {
  name: string;
  slug: string;
  kind: ApiKind;
  guide?: string;
  guidePart?: string;
  factory?: string;
}

export interface PublicApiDetail {
  members?: DeclaredApiMember[];
  methods?: DeclaredApiMember[];
  signatures?: string[];
  declaration?: string;
  type?: string;
  description?: string;
}

export function publicApiPath(slug: string) {
  return `/api/${slug}`;
}

export function isLongReferenceType(type: string) {
  return type.length > 72 || type.includes("\n");
}

export function publicApiSlug(name: string) {
  return name.replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .replace(/([a-z\d])([A-Z])/g, "$1-$2")
    .replaceAll(".", "-")
    .toLowerCase();
}

export function groupPublicApi(items: readonly PublicApiItem[]) {
  return apiGroups.map(group => ({ ...group, items: items.filter(item => item.kind === group.id) }));
}
