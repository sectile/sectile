import { readFile } from 'node:fs/promises'

// Vue puts a hyphen before every capital, so a run of capitals falls apart: `getID` is `get-i-d` in a template, and
// `get-id` does not reach it. One capital before a word stays readable: `getZIndex` is `get-z-index`.
const splitRun = /[A-Z]{2,}(?:s(?![a-z])|(?![a-z]))/

const keysOf = declared => Array.isArray(declared) ? declared : Object.keys(declared ?? {})

/** The components among the values that the public modules of a built package export, by the name of the export. */
export async function readPublicComponents(packageURL, output = 'dist') {
  const { exports } = JSON.parse(await readFile(new URL('package.json', packageURL), 'utf8'))
  const files = new Set(Object.values(exports).map(target => target?.import).filter(file => file?.endsWith('.js')))
  const modules = await Promise.all([...files].map(file => import(new URL(file.replace('./dist/', `./${output}/`), packageURL))))
  return Object.fromEntries(modules.flatMap(module => Object.entries(module)).filter(([, value]) => value?.props ?? value?.emits))
}

/** The props and events that a template can only reach letter by letter, such as `DataTableRow rowID`. */
export function findSplitComponentNames(components) {
  return Object.entries(components).flatMap(([component, { props, emits }]) =>
    [...keysOf(props), ...keysOf(emits)].filter(name => splitRun.test(name)).map(name => `${component} ${name}`))
}
