import ts from "typescript"

export function readExampleEventBindings(script: string) {
  const names = new Map<string, ts.Expression[]>()
  const factories = new Map<string, ts.Expression[]>()
  const builders = new Map([
    ["defineComponentHandlers", "defineComponentHandlers"],
    ["useComponentEvent", "useComponentEvent"],
  ])
  function keysFor(expression: string): readonly string[] {
    if (!names.size && !factories.size) return []
    const { statements } = ts.createSourceFile("binding.ts", `(${expression})`, ts.ScriptTarget.Latest)
    const first = statements[0]
    return first && ts.isExpressionStatement(first) ? [...new Set(events(first.expression))] : []
  }
  if (!script.includes("defineComponentHandlers") && !script.includes("useComponentEvent")) return keysFor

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

  function handlerNames(expression: ts.Expression, form: boolean, seen: Set<ts.Expression>): string[] {
    if (seen.has(expression)) return []
    seen.add(expression)
    const node = unwrapped(expression)
    if (ts.isIdentifier(node)) return names.get(node.text)?.flatMap(value => handlerNames(value, form, seen)) ?? []
    if (!ts.isObjectLiteralExpression(node)) return []
    return node.properties.flatMap(prop => {
      if (ts.isSpreadAssignment(prop)) return handlerNames(prop.expression, form, seen)
      const key = prop.name
      if (!key || !(ts.isIdentifier(key) || ts.isStringLiteral(key)) || (form && key.text === "schema")) return []
      return [key.text]
    })
  }

  function events(expression: ts.Expression, fromSubscription = false, seen = new Set<ts.Expression>()): string[] {
    if (seen.has(expression)) return []
    seen.add(expression)
    const node = unwrapped(expression)
    const visit = (value: ts.Expression) => events(value, fromSubscription, seen)
    if (ts.isIdentifier(node)) return names.get(node.text)?.flatMap(visit) ?? []
    if (ts.isConditionalExpression(node)) return [node.whenTrue, node.whenFalse].flatMap(visit)
    if (ts.isObjectLiteralExpression(node)) {
      return node.properties.flatMap(prop => ts.isSpreadAssignment(prop) ? visit(prop.expression) : [])
    }
    if (ts.isPropertyAccessExpression(node) && node.name.text === "bindings") return events(node.expression, true, seen)
    if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression)) return []
    const builder = builders.get(node.expression.text)
    const [component, options] = node.arguments
    if (builder === "defineComponentHandlers" && options && !fromSubscription) {
      return handlerNames(options, Boolean(component && ts.isStringLiteral(component) && component.text === "Form"), new Set())
    }
    if (builder === "useComponentEvent" && fromSubscription && options && ts.isStringLiteral(options)) return [options.text]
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
            if ((ts.isIdentifier(key) || ts.isStringLiteral(key)) && key.text === "bindings" && ts.isIdentifier(element.name)) {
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
