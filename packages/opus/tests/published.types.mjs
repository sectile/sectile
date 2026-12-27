// Reads the published types, so that a list of components in a test cannot leave out a new one.
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const file = fileURLToPath(new URL('../dist/index.d.ts', import.meta.url))
const program = ts.createProgram([file], {
  module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ESNext,
  lib: ['lib.esnext.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [], skipLibCheck: true, noEmit: true, strict: true,
})
const checker = program.getTypeChecker(), source = program.getSourceFile(file)
const typeOf = symbol => checker.getTypeOfSymbolAtLocation(symbol, source)
/** The props of a component: of its instance, or the first parameter of a generic one. */
const propsOf = type => [
  ...type.getConstructSignatures().map(signature => signature.getReturnType().getProperty('$props')),
  ...type.getCallSignatures().map(signature => signature.parameters[0]),
].filter(Boolean).map(typeOf)

/** The literal values that a prop takes, such as the steps of a size. */
const valuesOf = prop => (checker.getNonNullableType(typeOf(prop)).types ?? []).map(value => value.value)
/** The exported components with the types of their props. */
const components = checker.getExportsOfModule(checker.getSymbolAtLocation(source)).flatMap((symbol) => {
  const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
  if (!/^[A-Z]/u.test(symbol.name) || !(target.flags & ts.SymbolFlags.Value)) return []
  return [{ name: symbol.name, props: propsOf(typeOf(target)) }]
})

/** The names of the exported components with a prop, of which `matches` can read the literal values. */
export function componentExports(prop, matches = () => true) {
  return components.filter(({ props }) => props.some((type) => {
    const found = checker.getPropertyOfType(type, prop)
    return found !== undefined && matches(valuesOf(found))
  })).map(({ name }) => name)
}

/**
 * The props and listeners that each exported component has of its own, in any of its shapes. What every element takes
 * from Vue is left out. `text` says whether a prop takes a string.
 */
export function componentMembers() {
  return new Map(components.map(({ name, props }) => {
    const members = new Map()
    for (const type of props) for (const shape of type.isUnion() ? type.types : [type]) for (const prop of checker.getPropertiesOfType(shape)) {
      if (prop.declarations?.some(node => /[\\/]@vue[\\/]/u.test(node.getSourceFile().fileName))) continue
      const value = checker.getNonNullableType(typeOf(prop))
      members.set(prop.name, { text: (value.flags & ts.TypeFlags.String) !== 0, values: valuesOf(prop) })
    }
    return [name, members]
  }))
}
