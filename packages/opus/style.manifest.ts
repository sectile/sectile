import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Rollup } from 'vite'
import { publicComponents } from './src/public-registry.ts'
import { matchesOperator, type StyleManifest } from './src/styles/style-selection.ts'

// Class names and data attributes as they appear in built code. A name that ends in "-" comes from a template such as
// `opus-lightbox-${part}` and covers every name it starts.
const classNames = /(?<![\w-])opus-[a-zA-Z0-9][\w-]*/g
const attributeNames = /(?<![\w-])data-[a-z0-9][a-z0-9-]*/g
const barePrefix = /(?<![\w-])opus-(?:\$\{|["'`]\s*\+)/
// Scope values reach data-scope through literals, shared part helpers and profile options, so any string literal that
// equals a styled scope value counts.
const stringLiterals = /["'`]([a-z][a-z0-9-]*)["'`]/g
const styledScopes = /\[data-scope([\^$*]?=)["']?([a-z0-9-]+)/g
const imports = /(?:\bfrom|\bimport)\s*["']([^"']+)["']/g
const sectile = /^@sectile\//
const packageRoot = fileURLToPath(new URL('.', import.meta.url))

function filesIn(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory()
    ? filesIn(join(directory, entry.name))
    : entry.name.endsWith('.js') ? [join(directory, entry.name)] : [])
}

function packageDirectory(name: string, from: string) {
  for (let directory = from; ; directory = dirname(directory)) {
    const candidate = join(directory, 'node_modules', name)
    if (existsSync(join(candidate, 'package.json'))) return realpathSync(candidate)
    if (dirname(directory) === directory) throw new Error(`Cannot find ${name} for the style manifest.`)
  }
}

function resolveSectile(specifier: string, from: string) {
  const [scope, name, ...path] = specifier.split('/')
  const directory = packageDirectory(`${scope}/${name}`, from)
  const { exports } = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')) as {
    exports: Record<string, string | { import?: string; default?: string }>
  }
  const target = exports[path.length ? `./${path.join('/')}` : '.']
  const file = typeof target === 'string' ? target : target?.import ?? target?.default
  if (!file) throw new Error(`Cannot resolve ${specifier} for the style manifest.`)
  return join(directory, file)
}

/** Whether the stylesheet names a scope value, by an exact or a partial match. */
type StyledScopes = (scope: string) => boolean

function readStyledScopes(css: string): StyledScopes {
  const exact = new Set<string>()
  const partial = new Map<string, [operator: string, value: string]>()
  for (const [, operator, value] of css.matchAll(styledScopes)) {
    if (operator === '=') exact.add(value!)
    else partial.set(operator! + value!, [operator!, value!])
  }
  const patterns = [...partial.values()]
  return scope => exact.has(scope) || patterns.some(([operator, value]) => matchesOperator(operator, scope, value))
}

function scopesIn(code: string, styled: StyledScopes) {
  return [...code.matchAll(stringLiterals)].map(([, value]) => value!).filter(styled)
}

/** The styled data-scope values an @sectile entry and the @sectile modules it imports can render. */
function sectileScopes(specifier: string, styled: StyledScopes) {
  const scopes = new Set<string>()
  const visited = new Set<string>()
  const pending = [resolveSectile(specifier, packageRoot)]
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    if (visited.has(file)) continue
    visited.add(file)
    const code = readFileSync(file, 'utf8')
    for (const scope of scopesIn(code, styled)) scopes.add(scope)
    for (const [, imported] of code.matchAll(imports)) {
      if (imported!.startsWith('.')) pending.push(join(dirname(file), imported!))
      else if (sectile.test(imported!)) pending.push(resolveSectile(imported!, dirname(file)))
    }
  }
  return [...scopes].sort()
}

function sectileDependencies(directory: string) {
  const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')) as Record<string, Record<string, string> | undefined>
  return Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies }).filter(name => sectile.test(name))
}

/**
 * Attributes that @sectile packages render on their own, including packages they depend on, so a selection never
 * treats them as missing.
 */
function externalAttributes() {
  const names = new Set<string>()
  const visited = new Set<string>()
  const pending = sectileDependencies(packageRoot).map(name => packageDirectory(name, packageRoot))
  for (let directory = pending.pop(); directory !== undefined; directory = pending.pop()) {
    if (visited.has(directory)) continue
    visited.add(directory)
    for (const file of filesIn(join(directory, 'dist'))) {
      for (const [attribute] of readFileSync(file, 'utf8').matchAll(attributeNames)) names.add(attribute)
    }
    pending.push(...sectileDependencies(directory).map(name => packageDirectory(name, directory)))
  }
  return [...names].sort()
}

function specifiers(list: string) {
  return list.split(',').map(specifier => specifier.trim().split(/\s+as\s+/)).filter(([name]) => name)
}

/** Binds each public export name to the output module or @sectile entry that defines it. */
function definitions(code: string) {
  const sources = new Map<string, string>()
  for (const [, local, source] of code.matchAll(/import\s+([\w$]+)\s+from\s*"([^"]+)"/g)) sources.set(local!, source!)
  for (const [, list, source] of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*"([^"]+)"/g)) {
    for (const [imported, local = imported] of specifiers(list!)) sources.set(local!, source!)
  }
  const exported = new Map<string, string>()
  for (const [, list, source] of code.matchAll(/export\s*\{([^}]*)\}(?:\s*from\s*"([^"]+)")?/g)) {
    for (const [local, name = local] of specifiers(list!)) {
      const definition = source ?? sources.get(local!)
      // Family modules sit in exports/, so their relative sources resolve from the output root.
      if (definition) exported.set(name!, definition.replace(/^\.\.?\//, ''))
    }
  }
  return exported
}

export function createStyleManifest(bundle: Rollup.OutputBundle): StyleManifest {
  const stylesheet = bundle['styles.css']
  if (stylesheet?.type !== 'asset') throw new Error('Missing styles.css for the style manifest.')
  const styled = readStyledScopes(String(stylesheet.source))
  const chunks = new Map(Object.values(bundle).flatMap(file => file.type === 'chunk' ? [[file.fileName, file] as const] : []))
  const hooks: string[] = []
  const indexes = new Map<string, number>()
  const indexOf = (name: string) => indexes.get(name) ?? (indexes.set(name, hooks.push(name) - 1), hooks.length - 1)

  const modules: StyleManifest['modules'] = {}
  const addSectile = (specifier: string) => {
    modules[specifier] ??= { hooks: sectileScopes(specifier, styled).map(scope => indexOf(`data-scope=${scope}`)), imports: [] }
  }
  for (const [file, chunk] of chunks) {
    if (barePrefix.test(chunk.code)) throw new Error(`${file} builds class names from a bare "opus-" prefix, which style selection cannot follow.`)
    const names = new Set([
      ...[...chunk.code.matchAll(classNames), ...chunk.code.matchAll(attributeNames)].map(([name]) => name),
      ...scopesIn(chunk.code, styled).map(scope => `data-scope=${scope}`),
    ])
    const external = new Set([...chunk.code.matchAll(imports)].map(([, source]) => source!).filter(source => sectile.test(source)))
    for (const specifier of external) addSectile(specifier)
    modules[file] = {
      hooks: [...names].sort().map(indexOf),
      // A module that loads another on demand still needs that module's rules once it loads.
      imports: [...[...chunk.imports, ...chunk.dynamicImports].filter(imported => chunks.has(imported)), ...external],
    }
  }

  const familyChunks = [...chunks].filter(([file]) => file.startsWith('exports/'))
  if (familyChunks.length === 0) throw new Error('Missing the family export modules for the style manifest.')
  const defined = new Map(familyChunks.flatMap(([, chunk]) => [...definitions(chunk.code)]))
  const components: StyleManifest['components'] = {}
  for (const [name, registration] of Object.entries(publicComponents)) {
    const source = defined.get(name)
    if (!source || !(chunks.has(source) || sectile.test(source))) {
      throw new Error(`Cannot find the module that defines ${name} for the style manifest.`)
    }
    if (sectile.test(source)) addSectile(source);
    (components[name] ??= []).push(source)
    if (registration.owner !== name) (components[registration.owner] ??= []).push(source)
  }
  for (const files of Object.values(components)) files.splice(0, files.length, ...new Set(files))

  // Style recipes, style roles and theme helpers put these names on app elements without any component.
  const always = new Set(Object.entries(modules)
    .filter(([file]) => !file.startsWith('components/') && !sectile.test(file))
    .flatMap(([, module]) => module.hooks))

  return { hooks, modules, components, always: [...always].sort((a, b) => a - b), externalAttributes: externalAttributes() }
}
