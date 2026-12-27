import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const { sized, withoutDefault } = await import('./browser/sized-controls.mjs')

/** The frames of the date fields, which are measured with the fields that draw them. */
const drawnByTheControl = ['DateFieldAnchor', 'DateRangeFieldAnchor']

/** The exported components whose `size` is a step of the control scale, read from the published types. */
function sizedExports() {
  const file = fileURLToPath(new URL('../dist/index.d.ts', import.meta.url))
  const program = ts.createProgram([file], {
    module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ESNext,
    lib: ['lib.esnext.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [], skipLibCheck: true, noEmit: true, strict: true,
  })
  const checker = program.getTypeChecker(), source = program.getSourceFile(file)
  const typeOf = symbol => checker.getTypeOfSymbolAtLocation(symbol, source)
  const steps = ['lg', 'md', 'sm', 'xl', 'xs']
  /** The props of a component: of its instance, or the first parameter of a generic one. */
  const propsOf = type => [
    ...type.getConstructSignatures().map(signature => signature.getReturnType().getProperty('$props')),
    ...type.getCallSignatures().map(signature => signature.parameters[0]),
  ].filter(Boolean).map(typeOf)
  return checker.getExportsOfModule(checker.getSymbolAtLocation(source)).filter((symbol) => {
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
    if (!/^[A-Z]/u.test(symbol.name) || !(target.flags & ts.SymbolFlags.Value)) return false
    return propsOf(typeOf(target)).some((props) => {
      const size = checker.getPropertyOfType(props, 'size')
      const values = size === undefined ? [] : checker.getNonNullableType(typeOf(size)).types ?? []
      return steps.join() === values.map(value => value.value).toSorted().join()
    })
  }).map(symbol => symbol.name)
}

test('every exported control with a size is measured in the browsers, at every size and without one', () => {
  const measured = new Set([...Object.keys(sized), ...Object.keys(withoutDefault)].map(name => name.split(' ')[0]))
  assert.deepEqual([...measured].toSorted(), sizedExports().filter(name => !drawnByTheControl.includes(name)).toSorted())
})
