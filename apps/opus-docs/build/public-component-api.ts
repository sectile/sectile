import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import type { DeclaredApiMember } from "../app/data/catalog-reference";
import { catalog, catalogBySlug } from "../app/data/catalog.ts";
import { catalogNavigation } from "../app/data/catalog-navigation.ts";
import { layoutSlugs, renderlessSlugs } from "../app/data/docs-navigation.ts";
import { publicApiPath, publicApiSlug, type ApiKind, type PublicApiDetail, type PublicApiItem } from "../app/data/public-api.ts";

const declarationDirectory = fileURLToPath(new URL("../../../packages/ui/dist/", import.meta.url));
const virtualId = "virtual:public-component-api";
const apiId = "virtual:public-api";
interface PackageRegistry {
  readonly components: Record<string, { kind: string; owner: string }>;
  readonly composables: readonly string[];
  readonly utilities: readonly string[];
  readonly factories: Record<string, { owner: string; parts: readonly string[] }>;
}

function kebab(name: string) {
  return name.replace(/\B[A-Z]/g, letter => `-${letter.toLowerCase()}`);
}

function isVueIntrinsic(symbol: ts.Symbol) {
  const declarations = symbol.getDeclarations();
  return !!declarations?.length && declarations.every(node =>
    /\/node_modules\/(?:@vue\/|vue\/)/.test(node.getSourceFile().fileName));
}

function componentInterface(checker: ts.TypeChecker, type: ts.Type) {
  for (const signature of type.getConstructSignatures()) {
    const instance = signature.getReturnType();
    const props = instance.getProperty("$props");
    if (props) return { props: checker.getTypeOfSymbol(props), slots: instance.getProperty("$slots"), instance };
  }
  for (const signature of type.getCallSignatures()) {
    const [props, context, exposed] = signature.getParameters();
    if (props?.name !== "__VLS_props") continue;
    const slots = context && checker.getNonNullableType(checker.getTypeOfSymbol(context)).getProperty("slots");
    const exposedParameter = exposed?.name === "__VLS_exposed"
      ? checker.getNonNullableType(checker.getTypeOfSymbol(exposed)).getCallSignatures()[0]?.getParameters()[0]
      : undefined;
    return { props: checker.getTypeOfSymbol(props), slots, instance: exposedParameter && checker.getTypeOfSymbol(exposedParameter) };
  }
}

function declaredProps(type: ts.Type) {
  const variants = type.isUnion() ? type.types : [type];
  const members = new Map<string, ts.Symbol[]>();
  for (const variant of variants) {
    for (const prop of variant.getProperties()) {
      if (isVueIntrinsic(prop)) continue;
      const existing = members.get(prop.name);
      if (existing) existing.push(prop);
      else members.set(prop.name, [prop]);
    }
  }
  return { variants, members };
}

const guideOwners = new Map<string, { guide: string; guidePart?: string }>();
for (const { slug, title, parts } of catalog) {
  guideOwners.set(title, { guide: slug });
  for (const part of parts ?? []) {
    if (!guideOwners.has(part)) guideOwners.set(part, { guide: slug, guidePart: part });
  }
}
for (const slug of catalogNavigation.flatMap(group => [...group.slugs])) {
  if (!catalogBySlug.has(slug)) {
    const title = slug.split("-").map(part => part[0]!.toUpperCase() + part.slice(1)).join("");
    guideOwners.set(title, { guide: slug });
  }
}
const componentFamilies = [...guideOwners.keys()].filter(name => !guideOwners.get(name)?.guidePart)
  .sort((a, b) => b.length - a.length);

function guideOwner(name: string) {
  return guideOwners.get(name) ?? guideOwners.get(componentFamilies.find(root => name.startsWith(root)) ?? "");
}

function componentKind(name: string, registeredKind: string, guide?: string): ApiKind {
  if (registeredKind === "provider") return "provider";
  if (name === "Primitive" || name === "HostPortal" || name.startsWith("Virtualizer")) return "primitive";
  if (layoutSlugs.some(slug => slug === guide)) return "layout";
  if (registeredKind === "renderless" || renderlessSlugs.some(slug => slug === guide)) return "renderless";
  return "component";
}

export function readPublicApi(directory = declarationDirectory) {
  const declaration = join(directory, "index.d.ts");
  const registry = JSON.parse(readFileSync(join(directory, "public-registry.json"), "utf8")) as PackageRegistry;
  const composables = new Set(registry.composables);
  const registered = new Set([...Object.keys(registry.components), ...registry.composables, ...registry.utilities, ...Object.keys(registry.factories)]);
  const program = ts.createProgram([declaration], {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ESNext,
    skipLibCheck: true,
    strict: true,
  });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(declaration);
  const module = source && checker.getSymbolAtLocation(source);
  if (!module) throw new Error("Build @connextable/ui before generating its Playground API reference.");
  const exports = new Map(checker.getExportsOfModule(module).map(symbol => [symbol.name, symbol]));
  const aliases = new Map<string, string>();
  for (const [name, symbol] of exports) {
    for (const declaration of symbol.declarations ?? []) {
      if (ts.isExportSpecifier(declaration) && declaration.propertyName) aliases.set(declaration.propertyName.text, name);
    }
    if (symbol.flags & ts.SymbolFlags.Alias) aliases.set(checker.getAliasedSymbol(symbol).name, name);
  }
  const publicType = (type: string) => type.replace(/\b(?:UI|createUI)[A-Z]\w*/g, name => aliases.get(name) ?? name);
  const components: Record<string, DeclaredApiMember[]> = {};
  const references = new Map<string, { item: PublicApiItem; detail: PublicApiDetail }>();
  const typeFlags = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;

  function add(name: string, kind: ApiKind, detail: PublicApiDetail, factory?: string) {
    const slug = publicApiSlug(name);
    if (references.has(slug)) throw new Error(`Duplicate public API slug: ${slug}`);
    references.set(slug, { item: { name, slug, kind, ...guideOwner(name), factory }, detail });
  }

  function record(name: string, symbol: ts.Symbol, registeredKind: string, factory?: string) {
    const component = componentInterface(checker, checker.getTypeOfSymbol(symbol));
    if (!component) return false;
    const members: DeclaredApiMember[] = [];
    const props = declaredProps(component.props);
    for (const [propName, definitions] of props.members) {
      const event = /^on[A-Z]/.test(propName);
      const key = event ? `@${kebab(propName[2]!.toLowerCase() + propName.slice(3))}` : kebab(propName);
      const types = new Set(definitions.map(definition => {
        const type = checker.getTypeOfSymbol(definition);
        return publicType(checker.typeToString(event ? checker.getNonNullableType(type) : type, undefined, ts.TypeFormatFlags.NoTruncation));
      }));
      const type = event && types.size > 1 ? [...types].map(signature => `(${signature})`).join(" | ") : [...types].join(" | ");
      members.push({
        name: key,
        type,
        required: definitions.length === props.variants.length && definitions.every(definition => !(definition.flags & ts.SymbolFlags.Optional)) || undefined,
      });
    }
    if (component.slots) {
      for (const slot of checker.getNonNullableType(checker.getTypeOfSymbol(component.slots)).getProperties()) {
        if (isVueIntrinsic(slot) || slot.name.startsWith("$")) continue;
        members.push({
          name: `#${slot.name}`,
          type: publicType(checker.typeToString(checker.getNonNullableType(checker.getTypeOfSymbol(slot)), undefined, ts.TypeFormatFlags.NoTruncation)),
        });
      }
    }
    components[name] = members;
    const methods = component.instance?.getProperties().flatMap(member => {
      if (member.name.startsWith("$") || member.name.startsWith("_") || props.members.has(member.name) || isVueIntrinsic(member)) return [];
      const type = checker.getTypeOfSymbol(member);
      return type.getCallSignatures().length ? [{ name: member.name, type: publicType(checker.typeToString(type, undefined, typeFlags)) }] : [];
    });
    add(name, componentKind(name, registeredKind, guideOwner(name)?.guide), { members, methods }, factory);
    return true;
  }

  for (const [name, symbol] of exports) {
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    const description = ts.displayPartsToString(target.getDocumentationComment(checker)) || undefined;
    if (target.flags & ts.SymbolFlags.Value) {
      if (!registered.delete(name)) throw new Error(`Unregistered public declaration: ${name}`);
      const component = registry.components[name];
      if (component) {
        if (!record(name, symbol, component.kind)) throw new Error(`Registered component has no Vue declaration: ${name}`);
        continue;
      }
      const type = checker.getTypeOfSymbol(symbol);
      const signatures = type.getCallSignatures().map(signature => publicType(checker.signatureToString(signature, undefined, typeFlags)));
      add(name, composables.has(name) ? "composable" : "utility", {
        signatures: signatures.length ? signatures : undefined,
        type: signatures.length ? undefined : publicType(checker.typeToString(type, undefined, typeFlags)),
        description,
      });
    } else if (target.flags & ts.SymbolFlags.Type) {
      if (/^UI[A-Z]/.test(name)) throw new Error(`Prefixed public type: ${name}`);
      const node = target.declarations?.find(declaration => ts.isTypeAliasDeclaration(declaration) || ts.isInterfaceDeclaration(declaration));
      const declaration = node && (ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node))
        ? publicType(node.getText().replace(node.name.text, name)) : undefined;
      add(name, "type", { declaration, type: publicType(checker.typeToString(checker.getDeclaredTypeOfSymbol(target), undefined, typeFlags)), description });
    }
  }
  if (registered.size) throw new Error(`Missing public declarations: ${[...registered].join(", ")}`);
  for (const [factory, { owner, parts }] of Object.entries(registry.factories)) {
    const symbol = exports.get(factory);
    const signature = symbol && checker.getTypeOfSymbol(symbol).getCallSignatures()[0];
    const members = signature?.getReturnType().getProperties() ?? [];
    if (members.length !== parts.length || members.some(part => !parts.includes(part.name))) {
      throw new Error(`Unexpected return parts for ${factory}`);
    }
    for (const part of members) {
      if (!record(`${owner}.${part.name}`, part, part.name === "Provider" ? "provider" : "part", factory)) {
        throw new Error(`Missing Vue declaration for ${owner}.${part.name}`);
      }
    }
  }
  return { components, references };
}

export function publicComponentApi(directory = declarationDirectory) {
  const resolved = `\0${virtualId}`;
  const standaloneRoots = catalogNavigation.flatMap(group => [...group.slugs]).filter(slug => !catalogBySlug.has(slug)).map(slug =>
    slug.split("-").map(part => part[0]!.toUpperCase() + part.slice(1)).join(""));
  const roots = [...new Set([...catalog.map(entry => entry.title), ...standaloneRoots])]
    .sort((a, b) => b.length - a.length);
  const api = `\0${apiId}`;
  let declarations: ReturnType<typeof readPublicApi> | undefined;
  let apiPages: Array<Array<{ item: PublicApiItem; detail: PublicApiDetail }>> | undefined;

  return {
    name: "playground:public-component-api",
    apiPaths() {
      declarations ??= readPublicApi(directory);
      return [...declarations.references.keys()].map(publicApiPath);
    },
    resolveId(id: string) {
      if (id === virtualId || id.startsWith(`${virtualId}/`) || id === apiId || id.startsWith(`${apiId}/`)) return `\0${id}`;
    },
    load(id: string) {
      if (id === api || id.startsWith(`${api}/`)) {
        declarations ??= readPublicApi(directory);
        if (!apiPages) {
          const entries = [...declarations.references.values()].sort((a, b) => a.item.name.localeCompare(b.item.name, "en"));
          apiPages = [];
          for (let index = 0; index < entries.length; index += 24) apiPages.push(entries.slice(index, index + 24));
        }
        if (id !== api) {
          const page = apiPages[Number(id.slice(api.length + 1))] ?? [];
          return `export default ${JSON.stringify(Object.fromEntries(page.map(({ item, detail }) => [item.slug, detail])))};`;
        }
        const modules = apiPages.map((_, index) => `const load${index} = () => import(${JSON.stringify(`${apiId}/${index}`)});`);
        const items = apiPages.flatMap(page => page.map(({ item }) => item));
        const loaders = apiPages.flatMap((page, index) => page.map(({ item }) => {
          const slug = JSON.stringify(item.slug);
          return `${slug}: () => load${index}().then(module => module.default[${slug}])`;
        }));
        return `${modules.join("\n")}\nexport const items = ${JSON.stringify(items)};\nexport const load = {${loaders.join(",")}};`;
      }
      if (id !== resolved && !id.startsWith(`${resolved}/`)) return;
      declarations ??= readPublicApi(directory);
      const families = new Map<string, Record<string, DeclaredApiMember[]>>();
      for (const [name, members] of Object.entries(declarations.components)) {
        const root = name.includes(".") ? name.split(".")[0]! : roots.find(prefix => name.startsWith(prefix)) ?? name;
        const family = families.get(root) ?? {};
        family[name] = members;
        families.set(root, family);
      }
      if (id !== resolved) return `export default ${JSON.stringify(families.get(id.slice(resolved.length + 1)) ?? {})};`;

      const loaders = [...families].map(([root], index) =>
        `const load${index} = () => import(${JSON.stringify(`${virtualId}/${root}`)}).then(module => module.default);`);
      const entries = [...families.values()].flatMap((family, index) =>
        Object.keys(family).map(name => `${JSON.stringify(name)}: load${index}`));
      return `${loaders.join("\n")}\nexport default { ${entries.join(",")} };`;
    },
  };
}
