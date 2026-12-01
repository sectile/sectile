import ts from "typescript"

export function readExampleEventBindings(script: string) {
  const bindings = new Map<string, string[]>()
  function keysFor(expression: string): readonly string[] {
    const binding = /^([A-Za-z_$][\w$]*)(?:\s*\(|$)/.exec(expression.trim())?.[1]
    return binding ? bindings.get(binding) ?? [] : []
  }
  if (!script.includes("defineComponentHandlers")) return keysFor

  const { statements } = ts.createSourceFile("example.ts", script, ts.ScriptTarget.Latest)
  const builders = new Set(["defineComponentHandlers"])
  for (const statement of statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier) ||
        statement.moduleSpecifier.text !== "@connextable/ui") continue
    const imports = statement.importClause?.namedBindings
    if (!imports || !ts.isNamedImports(imports)) continue
    for (const { propertyName, name } of imports.elements) {
      if ((propertyName ?? name).text === "defineComponentHandlers") builders.add(name.text)
    }
  }

  function collect(name: ts.BindingName, expression?: ts.Expression) {
    if (!ts.isIdentifier(name) || !expression || !ts.isCallExpression(expression) ||
        !ts.isIdentifier(expression.expression) || !builders.has(expression.expression.text)) return
    const options = expression.arguments[1]
    if (!options || !ts.isObjectLiteralExpression(options)) return
    const keys = options.properties.flatMap(({ name: key }) =>
      key && (ts.isIdentifier(key) || ts.isStringLiteral(key)) && /^on[A-Z]/.test(key.text) ? [key.text] : [])
    bindings.set(name.text, [...(bindings.get(name.text) ?? []), ...keys])
  }

  for (const statement of statements) {
    if (ts.isVariableStatement(statement)) {
      for (const { name, initializer } of statement.declarationList.declarations) collect(name, initializer)
    } else if (ts.isFunctionDeclaration(statement) && statement.name) {
      for (const child of statement.body?.statements ?? []) {
        if (ts.isReturnStatement(child)) collect(statement.name, child.expression)
      }
    }
  }
  return keysFor
}
