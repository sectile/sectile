import ts from "typescript"

const printer = ts.createPrinter({ removeComments: true })
const generatedName = /\b__VLS_\w*/
const declarationLabel = "타입 선언 참고"

function codeOf(node: ts.Node) {
  return printer.printNode(ts.EmitHint.Unspecified, node, node.getSourceFile()).trim()
}

function memberNames(members: ts.NodeArray<ts.TypeElement>, showLiterals = false) {
  return members.flatMap(member => {
    if (ts.isIndexSignatureDeclaration(member)) return [`[${member.parameters.map(codeOf).join(", ")}]`]
    if (!member.name || generatedName.test(member.name.getText())) return []
    // Private unique-symbol brands validate assignment without adding a usable property.
    if (ts.isComputedPropertyName(member.name) && ts.isIdentifier(member.name.expression)) return []
    const name = codeOf(member.name)
    const type = ts.isPropertySignature(member) ? member.type : undefined
    const optional = member.questionToken ? "?" : ""
    if (showLiterals && type && (ts.isLiteralTypeNode(type) ||
      ts.isUnionTypeNode(type) && type.types.every(ts.isLiteralTypeNode))) {
      return [`${name}${optional}: ${briefType(type)}`]
    }
    const method = ts.isMethodSignature(member) || type && ts.isFunctionTypeNode(type)
    return [name + optional + (method ? "()" : "")]
  })
}

function limitedList(values: readonly string[], separator: string, limit: number) {
  const visible = values.slice(0, limit)
  if (visible.length < values.length) visible.push("…")
  return visible.join(separator)
}

function outlineType(node: ts.TypeNode): string {
  if (ts.isTypeLiteralNode(node)) {
    return node.members.length ? `{ ${limitedList(memberNames(node.members, true), ", ", 8) || "…"} }` : "{}"
  }
  if (ts.isParenthesizedTypeNode(node)) return `(${briefType(node.type)})`
  if (ts.isUnionTypeNode(node) || ts.isIntersectionTypeNode(node)) {
    return limitedList(node.types.map(type => ts.isTypeLiteralNode(type) ? outlineType(type) : briefType(type)),
      ts.isUnionTypeNode(node) ? " | " : " & ", 4)
  }
  if (ts.isFunctionTypeNode(node) || ts.isConstructorTypeNode(node)) {
    const parameters = node.parameters.map(parameter => {
      const name = `${parameter.dotDotDotToken ? "..." : ""}${codeOf(parameter.name)}${parameter.questionToken ? "?" : ""}`
      return parameter.type ? `${name}: ${briefType(parameter.type)}` : name
    })
    return `${ts.isConstructorTypeNode(node) ? "new " : ""}(${limitedList(parameters, ", ", 4)}) => ${briefType(node.type)}`
  }
  if (ts.isArrayTypeNode(node)) return `${briefType(node.elementType)}[]`
  if (ts.isTypeOperatorNode(node) && node.operator === ts.SyntaxKind.ReadonlyKeyword) {
    return `readonly ${briefType(node.type)}`
  }
  if (ts.isIndexedAccessTypeNode(node) && ts.isMappedTypeNode(node.objectType) && node.objectType.type) {
    return briefType(node.objectType.type)
  }
  if (ts.isConditionalTypeNode(node)) return "조건부 타입"
  if (ts.isMappedTypeNode(node)) return "매핑 타입"
  return declarationLabel
}

function briefType(node: ts.TypeNode): string {
  const reference = ts.isTypeReferenceNode(node) ? node.typeName
    : ts.isImportTypeNode(node) && !node.isTypeOf ? node.qualifier : undefined
  if (reference && !generatedName.test(reference.getText()) && (ts.isTypeReferenceNode(node) || ts.isImportTypeNode(node))) {
    const name = codeOf(reference)
    const argumentsText = node.typeArguments?.map(argument => {
      if (ts.isTypeLiteralNode(argument)) return outlineType(argument)
      return briefType(argument)
    }).join(", ")
    if (name === "NoInfer" && argumentsText) return argumentsText
    return argumentsText ? `${name}<${argumentsText.length <= 72 ? argumentsText : "…"}>` : name
  }
  const text = codeOf(node).replace(/\r?\n[ \t]*/g, " ")
  if (text.length <= 96 && !generatedName.test(text) && !/\bNoInfer</.test(text)) return text
  return outlineType(node)
}

function validationRest(parameter: ts.ParameterDeclaration, checker: ts.TypeChecker) {
  const type = parameter.type
  if (!parameter.dotDotDotToken || !type) return false
  if (ts.isTupleTypeNode(type)) return type.elements.length === 0
  if (!ts.isTypeReferenceNode(type)) return false
  const name = checker.getSymbolAtLocation(type.typeName)
  const target = name && name.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(name) : name
  const declared = target?.declarations?.find(ts.isTypeAliasDeclaration)?.type
  if (!declared || !ts.isConditionalTypeNode(declared)) return false
  // These rest tuples enforce constraints during type checking and never accept an argument.
  const branches = [declared.trueType, declared.falseType]
  return branches.every(branch => ts.isTupleTypeNode(branch) && (branch.elements.length === 0 ||
    branch.elements.length === 1 && branch.elements[0]?.kind === ts.SyntaxKind.NeverKeyword))
}

function omitInferenceMarkers<T extends ts.Node>(node: T, context: ts.TransformationContext): T {
  const visit: ts.Visitor = child => {
    if (ts.isTypeReferenceNode(child) && ts.isIdentifier(child.typeName) && child.typeName.text === "NoInfer" &&
      child.typeArguments?.length === 1) return visit(child.typeArguments[0]!)
    return ts.visitEachChild(child, visit, context)
  }
  return ts.visitEachChild(node, visit, context)
}

export function readCallSignature(
  name: string, signature: ts.Signature, target: ts.Symbol, checker: ts.TypeChecker,
  publicType: (text: string) => string, typeFlags: ts.TypeFormatFlags, returnAlias?: string,
) {
  const origin = signature.getDeclaration()
  const authored = origin && ts.isFunctionDeclaration(origin) && origin.name?.text === name &&
    origin.type && target.declarations?.includes(origin)
    ? origin : undefined
  // Keep authored names when the export shares their scope. For aliases, the
  // checker resolves types that may use the exported name for a different symbol.
  const declaration = publicType(`declare function ${name}${authored
    ? authored.getSourceFile().text.slice(authored.name!.end, authored.end)
    : checker.signatureToString(signature, undefined, typeFlags)}`)
  const viewNode = authored ?? ts.createSourceFile("signature.ts", declaration, ts.ScriptTarget.Latest, true)
    .statements.find(ts.isFunctionDeclaration)
  if (!viewNode?.type) throw new Error(`Cannot describe the call signature for ${name}.`)

  const visible = viewNode.parameters.filter(parameter => !authored || !validationRest(parameter, checker))
  const returned = viewNode.type
  let preview = declaration
  if (visible.length !== viewNode.parameters.length || returnAlias || /\bNoInfer\s*</.test(declaration)) {
    const display = ts.factory.updateFunctionDeclaration(viewNode, [ts.factory.createModifier(ts.SyntaxKind.DeclareKeyword)],
      undefined, ts.factory.createIdentifier(name), viewNode.typeParameters, visible,
      returnAlias ? ts.factory.createTypeReferenceNode(returnAlias) : returned, undefined)
    const transformed = ts.transform(display, [context => node => omitInferenceMarkers(node, context)])
    try {
      preview = publicType(printer.printNode(ts.EmitHint.Unspecified, transformed.transformed[0]!, viewNode.getSourceFile()).trim())
    } finally {
      transformed.dispose()
    }
  }
  const firstArgument = visible[0]?.type
  return {
    preview,
    description: ts.displayPartsToString(signature.getDocumentationComment(checker)).trim() || undefined,
    literalArgument: Boolean(firstArgument && ts.isLiteralTypeNode(firstArgument)),
    typeNodes: authored ? [...authored.typeParameters ?? [], ...visible, returned] : undefined,
  }
}

export function summarizeReferenceType(code: string, expression: boolean) {
  const expanded = generatedName.test(code)
  if (expression && !expanded && code.length <= 120) return
  const source = ts.createSourceFile("type.ts", expression ? `type Declaration = ${code}` : code, ts.ScriptTarget.Latest, true)
  const statement = source.statements[0]
  if (!statement) return
  if (ts.isTypeAliasDeclaration(statement)) {
    if (!expanded && code.length <= (expression ? 120 : 240)) return
    const summary = briefType(statement.type)
    return summary !== declarationLabel && summary.length < code.length ? summary : undefined
  }
  if (ts.isInterfaceDeclaration(statement)) {
    const fields = memberNames(statement.members, true)
    if (expanded || code.split("\n").length > 9 || fields.length < statement.members.length) {
      return `{ ${limitedList(fields, ", ", 8) || "…"} }`
    }
  }
}
