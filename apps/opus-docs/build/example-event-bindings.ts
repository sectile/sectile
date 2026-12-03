import ts from "typescript"

type ComponentBinding = { kind: "event" | "prop"; name: string }

export function readExampleComponentBindings(script: string) {
  const names = new Map<string, ts.Expression[]>()
  const factories = new Map<string, ts.Expression[]>()
  const builders = new Map([
    ["defineComponentHandlers", "defineComponentHandlers"],
    ["defineFormHandlers", "defineFormHandlers"],
    ["useComponentEvent", "useComponentEvent"],
  ])
  function keysFor(expression: string): readonly ComponentBinding[] {
    if (!names.size && !factories.size) return []
    const { statements } = ts.createSourceFile("binding.ts", `(${expression})`, ts.ScriptTarget.Latest)
    const first = statements[0]
    if (!first || !ts.isExpressionStatement(first)) return []
    return [...new Map(bindings(first.expression).map(key => [`${key.kind}:${key.name}`, key])).values()]
  }
  if (![...builders.keys()].some(name => script.includes(name))) return keysFor

  const { statements } = ts.createSourceFile("example.ts", script, ts.ScriptTarget.Latest)
  for (const statement of statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier) ||
        statement.moduleSpecifier.text !== "@connextable/ui") continue
    const imports = statement.importClause?.namedBindings
    if (!imports || !ts.isNamedImports(imports)) continue
    for (const { propertyName, name } of imports.elements) {
      const builder = builders.get((propertyName ?? name).text)
      if (builder) builders.set(name.text, builder)
    }
  }

  function unwrapped(expression: ts.Expression): ts.Expression {
    return ts.isParenthesizedExpression(expression) || ts.isAsExpression(expression) || ts.isSatisfiesExpression(expression)
      ? unwrapped(expression.expression) : expression
  }

  function objectFields(expression: ts.Expression, seen = new Set<ts.Expression>()): ts.ObjectLiteralElementLike[] {
    const node = unwrapped(expression)
    if (seen.has(node)) return []
    const ancestors = new Set(seen).add(node)
    if (ts.isIdentifier(node)) return names.get(node.text)?.flatMap(value => objectFields(value, ancestors)) ?? []
    if (!ts.isObjectLiteralExpression(node)) return []
    return node.properties.flatMap(prop => ts.isSpreadAssignment(prop) ? objectFields(prop.expression, ancestors) : [prop])
  }

  function fieldName(prop: ts.ObjectLiteralElementLike) {
    return prop.name && (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) ? prop.name.text : undefined
  }

  function handlerNames(expression: ts.Expression): string[] {
    return objectFields(expression).flatMap(prop => {
      const name = fieldName(prop)
      return name ? [name] : []
    })
  }

  function formEvents(expression: ts.Expression): string[] {
    const events = objectFields(expression).findLast(prop => fieldName(prop) === "events")
    if (events && ts.isPropertyAssignment(events)) return handlerNames(events.initializer)
    if (events && ts.isShorthandPropertyAssignment(events)) return handlerNames(events.name)
    return []
  }

  function bindings(expression: ts.Expression, fromBindingProperty = false, seen = new Set<ts.Expression>()): ComponentBinding[] {
    if (seen.has(expression)) return []
    seen.add(expression)
    const node = unwrapped(expression)
    const visit = (value: ts.Expression) => bindings(value, fromBindingProperty, seen)
    if (ts.isIdentifier(node)) return names.get(node.text)?.flatMap(visit) ?? []
    if (ts.isConditionalExpression(node)) return [node.whenTrue, node.whenFalse].flatMap(visit)
    if (ts.isObjectLiteralExpression(node)) {
      return node.properties.flatMap(prop => ts.isSpreadAssignment(prop) ? visit(prop.expression) : [])
    }
    if (ts.isPropertyAccessExpression(node) && node.name.text === "bindings") return bindings(node.expression, true, seen)
    if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression)) return []
    const builder = builders.get(node.expression.text)
    const [first, second] = node.arguments
    if (builder === "defineComponentHandlers" && second && !fromBindingProperty) {
      return handlerNames(second).map(name => ({ kind: "event", name }))
    }
    if (builder === "defineFormHandlers" && first && fromBindingProperty) {
      return [{ kind: "prop", name: "submit" }, ...formEvents(first).map(name => ({ kind: "event" as const, name }))]
    }
    if (builder === "useComponentEvent" && fromBindingProperty && second && ts.isStringLiteral(second)) {
      return [{ kind: "event", name: second.text }]
    }
    return factories.get(node.expression.text)?.flatMap(visit) ?? []
  }

  for (const statement of statements) {
    if (ts.isVariableStatement(statement)) {
      for (const { name, initializer } of statement.declarationList.declarations) {
        if (!initializer) continue
        if (ts.isIdentifier(name)) names.set(name.text, [initializer])
        else if (ts.isObjectBindingPattern(name)) {
          for (const element of name.elements) {
            const key = element.propertyName ?? element.name
            if (!element.dotDotDotToken && (ts.isIdentifier(key) || ts.isStringLiteral(key))
              && key.text === "bindings" && ts.isIdentifier(element.name)) {
              names.set(element.name.text, [ts.factory.createPropertyAccessExpression(initializer, "bindings")])
            }
          }
        }
      }
    } else if (ts.isFunctionDeclaration(statement) && statement.name) {
      const returns = (statement.body?.statements ?? []).flatMap(child =>
        ts.isReturnStatement(child) && child.expression ? [child.expression] : [])
      factories.set(statement.name.text, returns)
    }
  }
  return keysFor
}
