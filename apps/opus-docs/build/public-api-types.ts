import { createHash } from "node:crypto";
import ts from "typescript";
import { publicApiSlug, type PublicApiDetail, type PublicApiTypeReference } from "../app/data/public-api.ts";

type Declaration = ts.TypeAliasDeclaration | ts.InterfaceDeclaration;

const dependencyTypeDescriptions: {
  readonly [path: string]: { readonly [name: string]: string | undefined } | undefined;
} = {
  "@sectile/vue/dist/form/contracts.d.ts": {
    FormSchema: "Form 필드의 입력을 검증하는 스키마입니다. 검증에 성공하면 스키마의 출력값을 제출에 사용합니다.",
    FormValues: "폼의 입력값이나 출력값 객체를 읽기 전용으로 다룹니다.",
    FormSubmitHandler: "검증된 제출 이벤트를 받아 동기 또는 비동기로 제출 결과를 반환합니다.",
    FormSubmitResult: "반환값을 생략하거나 `ok`로 제출 성공 여부를 알립니다. 실패 시 표시할 오류를 함께 전달할 수 있습니다.",
  },
  "@sectile/form/dist/schema.d.ts": {
    StandardSchemaV1: "스키마 라이브러리가 검증 함수와 입출력 타입을 전달하는 Standard Schema 계약입니다.",
    Props: "스키마 버전, 검증 함수, 선택적인 입출력 타입 정보를 담습니다.",
    Options: "검증 라이브러리에 전달할 추가 설정을 담습니다.",
    Result: "검증에 성공하면 출력값을, 실패하면 문제 목록을 받습니다.",
    SuccessResult: "검증 또는 변환을 통과한 출력값을 `value`로 전달합니다.",
    FailureResult: "검증에서 발견한 문제를 `issues`로 전달합니다.",
    Types: "스키마의 입력과 출력 타입을 TypeScript에 알려줍니다.",
  },
};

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
      const dependencyPath = node.getSourceFile().fileName.split("/node_modules/").at(-1) ?? "";
      const detail = item.slug ? undefined : {
        declaration: publicType(node.getText()),
        description: dependencyTypeDescriptions[dependencyPath]?.[symbol.name]
          ?? (ts.displayPartsToString(symbol.getDocumentationComment(checker)) || undefined),
        relatedTypes: fromNode(node).filter(reference => reference !== key),
      };
      types.set(key, { item, detail });
    }
    return types;
  }

  return { fromNode, fromType, fromSignature, returnAlias, previews };
}
