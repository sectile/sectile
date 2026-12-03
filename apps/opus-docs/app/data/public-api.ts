import type { DeclaredApiMember, ReferenceRow } from "./catalog-reference.ts";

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

export interface DocumentedApiMember extends DeclaredApiMember {
  description: string;
  guideNote?: { guide: string; name: string; example?: string; default?: string };
}

export interface PublicApiSignature {
  code: string
  notes?: readonly string[]
}

export interface PublicApiDetail<Member extends DeclaredApiMember = DeclaredApiMember> {
  members?: Member[];
  transitions?: Member[];
  methods?: Member[];
  signature?: PublicApiSignature
  declaration?: string;
  type?: string;
  typeSummary?: string
  description?: string;
  relatedTypes?: readonly string[];
}

export interface PublicApiTypeReference {
  key: string;
  name: string;
  slug?: string;
}

export const publicApiManifestFile = "docs-api-manifest.json";

export interface PublicApiManifest {
  references: [string, { item: PublicApiItem; detail: PublicApiDetail }][];
  types: [string, { item: PublicApiTypeReference; detail?: PublicApiDetail }][];
}

export function resolveApiTypes(types: Readonly<Record<string, PublicApiTypeReference>>, keys: Iterable<string>, exclude: readonly string[] = []) {
  const seen = new Set(exclude);
  return [...keys].flatMap(key => {
    const item = types[key];
    if (!item || seen.has(key)) return [];
    seen.add(key);
    return [item];
  });
}

export function publicApiDeclaration(detail?: PublicApiDetail) {
  return detail?.declaration ?? detail?.type;
}

export function publicApiPath(slug: string) {
  return `/api/${slug}`;
}

export function resolveGuideMembers<Member extends DeclaredApiMember>(detail: PublicApiDetail<Member> | undefined, row: ReferenceRow) {
  if (row.topic || !detail) return [];
  const fields = (row.label ?? row.name).split(/\s+\/\s+/);
  const declarations: Member[] = [];
  for (const field of fields) {
    const name = field === "v-model" ? "model-value" : field.replace(/^v-model:/, "");
    const kebab = name.replace(/\B[A-Z]/g, letter => `-${letter.toLowerCase()}`);
    const member = detail.members?.find(member => member.name === name || member.name === kebab)
      ?? detail.methods?.find(method => method.name === name || name.startsWith(`${method.name}(`));
    if (!member) return [];
    declarations.push(member);
  }
  return declarations;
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
