declare module "virtual:public-component-api" {
  type Declarations = Readonly<Record<string, readonly import("~/data/catalog-reference").DeclaredApiMember[]>>;
  const loaders: Readonly<Partial<Record<string, () => Promise<Declarations>>>>;
  export default loaders;
}

declare module "virtual:public-api" {
  export const items: readonly import("~/data/public-api").PublicApiItem[];
  export const load: Readonly<Partial<Record<string, () => Promise<import("~/data/public-api").PublicApiDetail>>>>;
}
