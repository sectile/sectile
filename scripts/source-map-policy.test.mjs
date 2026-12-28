import assert from 'node:assert/strict'
import { SourceMap } from 'node:module'
import test from 'node:test'
import { transform } from 'esbuild'
import { validateSourceMapReport, validateSourceMapFiles } from './lib/source-map-policy.mjs'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { compactJavaScriptModule } from '../tools/tooling/compact-javascript.mjs'

test('JavaScript compaction retains full legal notices and pure annotations with adjacent maps', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'sectile-legal-'))
  const notice = '/*!\nCopyright fixture contributors.\nPermission to redistribute this fixture.\n*/'
  try {
    for (const annotation of ['', '/* @__PURE__ */', '/*#__PURE__*/']) {
      const path = join(directory, 'fixture.js')
      await writeFile(path, `${notice}\nexport const value = ${annotation} Object.freeze({});\n//# sourceMappingURL=fixture.js.map\n`)
      await writeFile(path + '.map', JSON.stringify({ version: 3, file: 'fixture.js', sources: ['fixture.js'], names: [], mappings: ';;;;AAAA' }))
      await compactJavaScriptModule(path)
      const code = await readFile(path, 'utf8')
      assert.ok(code.replace(/\s+/gu, ' ').includes(notice.replace(/\s+/gu, ' ')))
      assert.equal(/=\s*\/\*\s*[@#]__PURE__\s*\*\/\s*Object/u.test(code), annotation !== '')
      const map = JSON.parse(await readFile(path + '.map', 'utf8'))
      assert.deepEqual(map.sources, ['fixture.js'])
      assert.equal(map.file, 'fixture.js')
      assert.match(code, /sourceMappingURL=fixture.js.map/u)
    }
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('a package without side effects gets a pure mark on each value that its modules make, with a map that still fits', async () => {
  const lines = [
    'import { h, defineComponent } from "vue";',
    'import { parts } from "./parts.js";',
    'export const plain = 1;',
    'export const icon = h("svg", { size: h(1) }), dot = h("dot");',
    'const extended = { ...parts, title: parts.title, size: h(2) };',
    'export const fixed = Object.freeze([h(3)]);',
    'export const text = `size-${icon}`;',
    'export const later = () => h("later", extended);',
    'export class Shape { area = h("area"); }',
    'let count = 0;',
    'export const next = ++count;',
    'export const assigned = count = h("assigned");',
    'export const marked = /* @__PURE__ */ h("marked");',
    'export default defineComponent({ name: "Fixture" });',
    'export enum Size { Small = 1 }',
  ]
  const directory = await mkdtemp(join(tmpdir(), 'sectile-pure-'))
  const compact = async (options) => {
    const path = join(directory, 'fixture.js')
    const emitted = await transform(lines.join('\n'), { loader: 'ts', sourcemap: 'external', sourcefile: 'fixture.ts' })
    await writeFile(path, `${emitted.code}//# sourceMappingURL=fixture.js.map\n`)
    await writeFile(`${path}.map`, emitted.map)
    await compactJavaScriptModule(path, options)
    return { code: await readFile(path, 'utf8'), map: new SourceMap(JSON.parse(await readFile(`${path}.map`, 'utf8'))) }
  }
  try {
    const { code, map } = await compact({ pureModules: true })
    const pure = '/*@__PURE__*/'
    for (const text of [
      `icon=${pure}h("svg",{size:${pure}h(1)}),dot=${pure}h("dot")`,
      // A bundler keeps a value that reads an object, so a pure function holds it. Its mark covers the calls in it.
      `extended=${pure}(()=>({...parts,title:parts.title,size:h(2)}))()`,
      // The name that a call reads is covered by the mark of the call.
      `fixed=${pure}Object.freeze([${pure}h(3)])`,
      `text=${pure}(()=>\`size-\${icon}\`)()`,
      `${pure}defineComponent({name:"Fixture"})`,
      // What runs later, and what changes a variable, stays as it is.
      'later=()=>h("later",extended)', 'area=h("area")', 'next=++count', 'assigned=count=h("assigned")', 'plain=1',
    ]) assert.ok(code.includes(text), `${text}\n${code}`)
    assert.match(code, /marked=\/\* @__PURE__ \*\/h\("marked"\)/u)
    for (const text of ['"dot"', 'title:', 'parts.title', 'icon}', '"later"', 'count;', '"marked"', '"Fixture"']) {
      const line = lines.findIndex((value) => value.includes(text))
      const { originalLine, originalColumn } = map.findEntry(0, code.indexOf(text))
      assert.deepEqual([originalLine, originalColumn], [line, lines[line].indexOf(text)], text)
    }
    // The compiler calls the enum `Size2` where it fills it. Every other name stands in the code itself.
    assert.deepEqual(map.payload.names, ['Size'])
    assert.equal(map.findEntry(0, code.indexOf('Size2[')).name, 'Size')
    const { code: unmarked } = await compact()
    assert.match(unmarked, /icon=h\("svg"/u)
    assert.match(unmarked, /marked=\/\* @__PURE__ \*\/h\("marked"\)/u)
  } finally { await rm(directory, { recursive: true, force: true }) }
})

const valid = () => new Map([
  ['dist/index.js', 'export {};\n//# sourceMappingURL=index.js.map\n'],
  ['dist/index.js.map', JSON.stringify({ version: 3, file: 'index.js', sourceRoot: '', sources: ['../src/index.ts'], names: [], mappings: '' })],
  ['dist/index.d.ts', 'export {};\n'],
])

test('source-map checks require exact package coverage without duplicates', () => {
  const entry = { package: 'fixture', declarationMapFiles: 0, packed: { tarballBytes: 100, unpackedBytes: 100 } }
  const baseline = { schemaVersion: 1, packages: [entry] }
  assert.doesNotThrow(() => validateSourceMapReport(structuredClone(baseline), baseline))
  for (const packages of [[], [entry, entry], [{ ...entry, package: 'unexpected' }]]) {
    assert.throws(() => validateSourceMapReport({ schemaVersion: 1, packages }, baseline), /package coverage/u)
  }
  assert.throws(() => validateSourceMapReport(baseline, { schemaVersion: 1, packages: [entry, entry] }), /duplicate source-map baseline/u)
  const current = structuredClone(baseline)
  current.packages[0].packed = { tarballBytes: 1_000_000, unpackedBytes: 1_000_000 }
  assert.doesNotThrow(() => validateSourceMapReport(current, baseline))
})

test('external JavaScript maps without embedded sources pass', () => {
  assert.deepEqual(validateSourceMapFiles(valid()), {
    javascriptFiles: 1,
    declarationFiles: 1,
    sourceMapFiles: 1,
    declarationMapFiles: 0,
  })
})

test('CSS maps resolve to shipped sources and reject dangling, orphan and private inputs', () => {
  const data = valid()
  data.set('dist/default.css', '.a{}\n/*# sourceMappingURL=default.css.map */')
  data.set('dist/default.source.css', '.a {}')
  data.set('dist/default.css.map', JSON.stringify({ version: 3, file: 'default.css', sources: ['default.source.css'], names: [], mappings: '' }))
  assert.equal(validateSourceMapFiles(data).cssSourceMapFiles, 1)
  const missing = new Map(data); missing.delete('dist/default.source.css')
  assert.throws(() => validateSourceMapFiles(missing), /CSS source must be shipped/u)
  const orphan = new Map(data); orphan.delete('dist/default.css')
  assert.throws(() => validateSourceMapFiles(orphan), /every CSS map/u)
  const dangling = new Map(data); dangling.delete('dist/default.css.map')
  assert.throws(() => validateSourceMapFiles(dangling), /dangling CSS/u)
  const inline = new Map(data); inline.set('dist/default.css', '/*# sourceMappingURL=data:application/json;base64,e30= */')
  assert.throws(() => validateSourceMapFiles(inline), /CSS map must be adjacent/u)
  const privateSource = new Map(data); privateSource.set('dist/default.css.map', JSON.stringify({ version: 3, file: 'default.css', sources: ['/private/source.css'] }))
  assert.throws(() => validateSourceMapFiles(privateSource), /private or URL source path/u)
})

test('intentional unmapped, inline, dangling, declaration-map, and sourcesContent fixtures fail', () => {
  const unmapped = valid(); unmapped.set('dist/index.js', 'export {};\n')
  assert.throws(() => validateSourceMapFiles(unmapped), /exactly one external/u)
  const inline = valid(); inline.set('dist/index.js', 'export {};\n//# sourceMappingURL=data:application\/json;base64,e30=\n')
  assert.throws(() => validateSourceMapFiles(inline), /inline source maps/u)
  const dangling = valid(); dangling.delete('dist/index.js.map')
  assert.throws(() => validateSourceMapFiles(dangling), /dangling sourceMappingURL/u)
  const declarations = valid(); declarations.set('dist/index.d.ts.map', '{}')
  assert.throws(() => validateSourceMapFiles(declarations), /declaration maps/u)
  const staleDeclaration = valid(); staleDeclaration.set('dist/index.d.ts', 'export {};\n//# sourceMappingURL=index.d.ts.map\n')
  assert.throws(() => validateSourceMapFiles(staleDeclaration), /stale declaration-map/u)
  const embedded = valid(); embedded.set('dist/index.js.map', JSON.stringify({ version: 3, file: 'index.js', sources: ['../src/index.ts'], sourcesContent: [''], names: [], mappings: '' }))
  assert.throws(() => validateSourceMapFiles(embedded), /sourcesContent/u)
  const privatePath = valid(); privatePath.set('dist/index.js.map', JSON.stringify({ version: 3, file: 'index.js', sources: ['/Users/private/src/index.ts'], names: [], mappings: '' }))
  assert.throws(() => validateSourceMapFiles(privatePath), /private or URL source path/u)
})
