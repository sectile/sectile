import { readFileSync } from 'node:fs'
import { findPackageJSON } from 'node:module'
import type { DeclaredApiMember } from '../app/data/catalog-reference.ts'

type MemberDefaults = Pick<DeclaredApiMember, 'default' | 'inheritedDefault'>

interface PropOptions {
  type?: unknown
  default?: unknown
}

/** The Vue components behind the Opus ones whose names differ. */
const roots: Readonly<Record<string, string>> = {
  DateField: 'DatePickerRoot',
  DateRangeField: 'DateRangePickerRoot',
  DateTimeField: 'DateTimePickerRoot',
  DateTimeRangeField: 'DateTimeRangePickerRoot',
  Sheet: 'DrawerRoot',
  TimeField: 'TimePickerRoot',
}

function kebab(name: string) {
  return name.replace(/\B[A-Z]/g, letter => `-${letter.toLowerCase()}`)
}

function literal(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(literal).join(', ')}]`
  if (typeof value !== 'object' || value === null) return String(value)
  const fields = Object.entries(value).map(([key, field]) => `${key}: ${literal(field)}`)
  return fields.length ? `{ ${fields.join(', ')} }` : '{}'
}

/** The value Vue gives a prop that is left out. One that is computed is told by the description. */
function propDefault(options: PropOptions | null): string | undefined {
  const types: unknown[] = [options?.type].flat()
  const declared = options?.default
  const value = typeof declared === 'function' && !types.includes(Function) ? declared({})
    : options && !('default' in options) && types.includes(Boolean) ? false
      : declared
  if (value === undefined || typeof value === 'function') return
  return typeof value === 'string' && value ? value : literal(value)
}

function readDefaults(component: unknown) {
  const defaults = new Map<string, string>()
  const props = (component as { props?: Record<string, PropOptions | null> | string[] } | undefined)?.props
  if (!props || Array.isArray(props)) return defaults
  for (const [name, options] of Object.entries(props)) {
    const value = propDefault(options)
    if (value !== undefined) defaults.set(kebab(name), value)
  }
  return defaults
}

/** Reads the exports of every public subpath of the Vue package. */
async function loadVueComponents() {
  const name = '@sectile/vue'
  const manifest = findPackageJSON(name, import.meta.url)
  if (!manifest) throw new Error(`Could not resolve ${name}.`)
  const { exports } = JSON.parse(readFileSync(manifest, 'utf8')) as { exports: Record<string, { import?: string } | string> }
  const subpaths = Object.entries(exports).flatMap(([subpath, target]) =>
    typeof target === 'object' && target.import?.endsWith('.js') ? [subpath.slice(1)] : [])
  const modules: Record<string, unknown>[] = await Promise.all(subpaths.map(subpath => import(`${name}${subpath}`)))
  return Object.assign({}, ...modules) as Record<string, unknown>
}

/** Reads the defaults of the components from the built packages, by component and prop. */
export async function readComponentDefaults(names: Iterable<string>) {
  const [opus, vue] = await Promise.all([import('@sectile/opus') as Promise<Record<string, unknown>>, loadVueComponents()])
  return new Map([...names].map(name => {
    const own = readDefaults(opus[name])
    // A prop that Opus leaves out keeps the default of the component behind it, except a name, which Opus writes itself.
    const inherited = readDefaults(vue[roots[name] ?? `${name}Root`] ?? vue[name])
    inherited.delete('label')
    const members = new Map<string, MemberDefaults>()
    for (const prop of new Set([...own.keys(), ...inherited.keys()])) {
      members.set(prop, { default: own.get(prop), inheritedDefault: inherited.get(prop) })
    }
    return [name, members] as const
  }))
}
