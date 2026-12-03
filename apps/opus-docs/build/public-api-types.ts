import { createHash } from "node:crypto";
import ts from "typescript";
import { publicApiSlug, type PublicApiDetail, type PublicApiTypeReference } from "../app/data/public-api.ts";

type Declaration = ts.TypeAliasDeclaration | ts.InterfaceDeclaration;

export function createApiTypeReferences(
  program: ts.Program, exports: ReadonlyMap<string, ts.Symbol>, publicType: (type: string) => string,
) {
  const checker = program.getTypeChecker();
  const resolve = (symbol: ts.Symbol) => symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const publicSymbols = new Map([...exports].map(([name, symbol]) => [resolve(symbol), name]));
  const returnAliases = new Map<ts.Symbol, ts.Symbol>()
  for (const symbol of publicSymbols.keys()) {
    const alias = symbol.declarations?.find(ts.isTypeAliasDeclaration)
    if (!alias || alias.typeParameters?.length || !ts.isTypeReferenceNode(alias.type)) continue
    const { typeName, typeArguments } = alias.type
    if (!ts.isIdentifier(typeName) || typeName.text !== "ReturnType" || typeArguments?.length !== 1) continue
    const source = typeArguments[0]!
    if (!ts.isTypeQueryNode(source) || source.typeArguments?.length) continue
    const callable = checker.getSymbolAtLocation(source.exprName)
    const utility = checker.getSymbolAtLocation(typeName)
    if (callable && utility?.declarations?.some(node => program.isSourceFileDefaultLibrary(node.getSourceFile()))) {
      returnAliases.set(resolve(callable), symbol)
    }
  }
  const declarations = new Map<string, { item: PublicApiTypeReference; node: Declaration; symbol: ts.Symbol }>();
  const typeReferences = new Map<ts.Type, readonly string[]>();

  function record(symbol: ts.Symbol) {
    const target = resolve(symbol);
    const node = target.declarations?.find((declaration): declaration is Declaration =>
      ts.isTypeAliasDeclaration(declaration) || ts.isInterfaceDeclaration(declaration));
    if (!node) return;
    const file = node.getSourceFile();
    const publicName = publicSymbols.get(target);
    if (!publicName && (program.isSourceFileDefaultLibrary(file) || /\/node_modules\/(?:@vue\/|vue\/)/.test(file.fileName))) return;
    const slug = publicName && publicApiSlug(publicName);
    const key = slug ?? `type:${createHash("sha256").update(`${file.fileName}:${node.pos}`).digest("hex").slice(0, 16)}`;
    if (!declarations.has(key)) declarations.set(key, { item: { key, name: publicName ?? target.name, slug }, node, symbol: target });
    return key;
  }

  function fromNode(node: ts.Node | undefined) {
    const keys = new Set<string>();
    function visit(node: ts.Node) {
      if (ts.isTypeReferenceNode(node) || ts.isImportTypeNode(node) || ts.isExpressionWithTypeArguments(node)) {
        const name = ts.isTypeReferenceNode(node) ? node.typeName : ts.isImportTypeNode(node) ? node.qualifier : node.expression;
        const identifier = name && (ts.isQualifiedName(name) ? name.right : ts.isPropertyAccessExpression(name) ? name.name : name);
        if (identifier && ts.isIdentifier(identifier)) {
          // TypeScript attaches the resolved symbol to names it synthesizes for anonymous and mapped types.
          const symbol = checker.getSymbolAtLocation(identifier) ?? (identifier as ts.Identifier & { symbol?: ts.Symbol }).symbol;
          const key = symbol && record(symbol);
          if (key) keys.add(key);
        }
      }
      ts.forEachChild(node, visit);
    }
    if (node) visit(node);
    return [...keys];
  }

  const flags = ts.NodeBuilderFlags.NoTruncation;
  function fromType(type: ts.Type) {
    let related = typeReferences.get(type);
    if (!related) {
      related = fromNode(checker.typeToTypeNode(type, undefined, flags));
      typeReferences.set(type, related);
    }
    return related;
  }

  function fromSignature(signature: ts.Signature) {
    return fromNode(checker.signatureToSignatureDeclaration(signature, ts.SyntaxKind.FunctionType, undefined, flags));
  }

  function returnAlias(callable: ts.Symbol) {
    const symbol = returnAliases.get(callable)
    if (symbol) return { name: publicSymbols.get(symbol)!, key: record(symbol)! }
  }

  function previews() {
    const types = new Map<string, { item: PublicApiTypeReference; detail?: Omit<PublicApiDetail, "members" | "methods" | "transitions"> }>();
    for (const [key, { item, node, symbol }] of declarations) {
      const detail = item.slug ? undefined : {
        declaration: publicType(node.getText()),
        description: ts.displayPartsToString(symbol.getDocumentationComment(checker)) || undefined,
        relatedTypes: fromNode(node).filter(reference => reference !== key),
      };
      types.set(key, { item, detail });
    }
    return types;
  }

  return { fromNode, fromType, fromSignature, returnAlias, previews };
}
