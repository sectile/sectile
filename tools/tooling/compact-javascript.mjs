import { readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { parse } from 'acorn'
import { transform } from 'esbuild'
import { minify } from 'terser'

/**
 * TypeScript emits a map for every module. Vite emits none for modules without
 * original source, such as barrels and plugin helpers, and a map with no sources
 * for SFC wrapper modules. `allowUnmapped` leaves those modules as emitted and
 * removes the empty maps with their `sourceMappingURL` comments.
 *
 * `pureModules` states that no module of the package has a side effect, so that
 * every value a module makes while it loads can be dropped with the names that
 * nothing imports. A bundler needs that written at each call.
 */
export async function compactJavaScript(directory, options = {}) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) {
      await compactJavaScript(path, options)
      continue
    }
    if (!entry.isFile() || !path.endsWith('.js')) continue
    await compactJavaScriptModule(path, options)
  }
}

export async function compactJavaScriptModule(path, { allowUnmapped = false, pureModules = false } = {}) {
  const mapPath = `${path}.map`
  let sourceMap = await readFile(mapPath, 'utf8').catch((error) => {
    if (allowUnmapped && error.code === 'ENOENT') return undefined
    throw error
  })
  if (sourceMap === undefined) return
  const file = basename(path)
  let source = await readFile(path, 'utf8')
  if (JSON.parse(sourceMap).sources.length === 0) {
    if (!allowUnmapped) return
    const reference = `//# sourceMappingURL=${basename(mapPath)}`
    if (!source.trimEnd().endsWith(reference)) throw new Error(`${path}: expected its adjacent sourceMappingURL`)
    await writeFile(path, `${source.trimEnd().slice(0, -reference.length).trimEnd()}\n`)
    await rm(mapPath)
    return
  }
  if (pureModules) ({ source, sourceMap } = markPureValues(source, sourceMap))
  // Esbuild consumes pure annotations during whitespace minification. Keep
  // those modules on Terser so downstream bundlers retain tree-shaking proof.
  const compacted = /[@#]__PURE__/u.test(source)
    ? await compactAnnotatedJavaScript(source, sourceMap, file, basename(mapPath))
    : await compactPlainJavaScript(source, sourceMap, file, basename(mapPath))
  if (compacted.map.sources.length === 0) return
  await writeFile(path, compacted.code)
  await writeFile(mapPath, JSON.stringify(compacted.map))
}

const pure = '/*@__PURE__*/'
const runsLater = /^(?:Function|ArrowFunction|Class)/u
const changesState = /^(?:Assignment|Update|Await)Expression$/u
// A getter or a conversion to text could run here, so no bundler drops these, not even as an argument of a pure call.
const readsObject = /^(?:MemberExpression|SpreadElement|TaggedTemplateExpression)$/u
const readsText = ({ type, expressions }) => type === 'TemplateLiteral' && expressions.length > 0

/** Annotates the calls in the initial values of a module, and holds a value that reads an object in a pure function. */
function markPureValues(source, sourceMap) {
  const insertions = []
  for (const statement of parse(source, { ecmaVersion: 2022, sourceType: 'module' }).body) {
    const declaration = statement.declaration ?? statement
    const values = declaration.type === 'VariableDeclaration'
      ? declaration.declarations.map(({ init }) => init)
      : statement.type === 'ExportDefaultDeclaration' ? [declaration] : []
    for (const value of values) insertions.push(...pureValue(source, value))
  }
  if (insertions.length === 0) return { source, sourceMap }
  insertions.sort((first, second) => first.offset - second.offset)
  let marked = ''
  let end = 0
  for (const { offset, text } of insertions) {
    marked += source.slice(end, offset) + text
    end = offset
  }
  return { source: marked + source.slice(end), sourceMap: moveMappings(source, sourceMap, insertions) }
}

function pureValue(source, value) {
  const calls = new Set()
  let reads = false
  let stateful = false
  const visit = (node) => {
    if (Array.isArray(node)) { node.forEach(visit); return }
    if (node === null || typeof node !== 'object' || typeof node.type !== 'string' || runsLater.test(node.type)) return
    if (changesState.test(node.type)) stateful = true
    if (readsObject.test(node.type) || readsText(node)) reads = true
    if (/^(?:Call|New)Expression$/u.test(node.type)) {
      calls.add(node.start)
      // The mark of a call covers the name it calls, as in `Object.freeze`.
      if (isName(node.callee)) { visit(node.arguments); return }
    }
    Object.values(node).forEach(visit)
  }
  visit(value)
  if (stateful) return []
  // The mark of the function covers every call in it.
  if (reads) return [{ offset: value.start, text: `${pure}(()=>(` }, { offset: value.end, text: '))()' }]
  return [...calls]
    .filter((offset) => !/\/\*\s*[@#]__PURE__\s*\*\/\s*$/u.test(source.slice(0, offset)))
    .map((offset) => ({ offset, text: pure }))
}

function isName({ type, computed, object }) {
  return type === 'Identifier' || (type === 'MemberExpression' && !computed && isName(object))
}

/** Moves the generated columns of a source map past the text put into its lines. */
function moveMappings(source, sourceMap, insertions) {
  const map = JSON.parse(sourceMap)
  const pending = insertions.map(({ offset, text }) => {
    const before = source.slice(0, offset)
    return { line: before.split('\n').length - 1, column: offset - before.lastIndexOf('\n') - 1, length: text.length }
  })
  map.mappings = map.mappings.split(';').map((line, index) => {
    const moves = pending.filter((move) => move.line === index)
    if (moves.length === 0 || line === '') return line
    let column = 0
    let previous = 0
    return line.split(',').map((segment) => {
      const { value, length } = readVLQ(segment)
      column += value
      const moved = column + moves.reduce((total, move) => total + (move.column <= column ? move.length : 0), 0)
      const written = writeVLQ(moved - previous) + segment.slice(length)
      previous = moved
      return written
    }).join(',')
  }).join(';')
  return JSON.stringify(map)
}

/** Terser repeats every identifier in its map. Compaction renames none, so a name that stands in the code itself is left out. */
function withoutRepeatedNames(code, map) {
  const lines = code.split('\n')
  const identifier = /[$\p{ID_Continue}]+/uy
  const names = []
  let read = 0
  let written = 0
  const mappings = map.mappings.split(';').map((line, index) => {
    let column = 0
    return line.split(',').map((segment) => {
      if (segment === '') return segment
      const fields = []
      let end = 0
      for (let start = 0; start < segment.length; start = end) {
        const { value, length } = readVLQ(segment, start)
        fields.push({ value, start })
        end = start + length
      }
      column += fields[0].value
      if (fields.length < 5) return segment
      read += fields[4].value
      const place = segment.slice(0, fields[4].start)
      identifier.lastIndex = column
      if (identifier.exec(lines[index])?.[0] === map.names[read]) return place
      const position = names.includes(map.names[read]) ? names.indexOf(map.names[read]) : names.push(map.names[read]) - 1
      const name = writeVLQ(position - written)
      written = position
      return place + name
    }).join(',')
  }).join(';')
  return { ...map, names, mappings }
}

const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/** The number of a source-map segment that starts at `start`, and how many characters it takes. */
function readVLQ(segment, start = 0) {
  let value = 0
  let length = 0
  let digit
  do {
    digit = digits.indexOf(segment[start + length])
    value += (digit & 31) << (5 * length)
    length++
  } while (digit & 32)
  return { value: value & 1 ? -(value >> 1) : value >> 1, length }
}

function writeVLQ(value) {
  let rest = value < 0 ? (-value << 1) | 1 : value << 1
  let text = ''
  do {
    const digit = rest & 31
    rest >>= 5
    text += digits[rest > 0 ? digit | 32 : digit]
  } while (rest > 0)
  return text
}

async function compactAnnotatedJavaScript(source, sourceMap, file, mapFile) {
  const compacted = await minify({ [file]: source.replace(/\/\/# sourceMappingURL=.*$/u, '') }, {
    compress: false,
    ecma: 2022,
    mangle: false,
    module: true,
    format: {
      comments: 'some',
      keep_numbers: true,
      preserve_annotations: true,
      quote_style: 3,
    },
    sourceMap: {
      asObject: true,
      content: sourceMap,
      filename: file,
      url: mapFile,
    },
  })
  if (compacted.code === undefined || compacted.map === undefined) {
    throw new Error(`JavaScript compaction produced no output: ${file}`)
  }
  return { code: `${compacted.code}\n`, map: withoutRepeatedNames(compacted.code, compacted.map) }
}

async function compactPlainJavaScript(source, sourceMap, file, mapFile) {
  const embeddedSourceMap = `//# sourceMappingURL=data:application/json;base64,${Buffer.from(sourceMap).toString('base64')}`
  const compacted = await transform(source.replace(/\/\/# sourceMappingURL=.*$/u, embeddedSourceMap), {
    loader: 'js',
    format: 'esm',
    target: 'es2022',
    minifyIdentifiers: false,
    minifySyntax: false,
    minifyWhitespace: true,
    sourcemap: 'external',
    sourcefile: file,
    sourcesContent: false,
  })
  const map = JSON.parse(compacted.map)
  map.file = file
  return { code: `${compacted.code}//# sourceMappingURL=${mapFile}\n`, map }
}
