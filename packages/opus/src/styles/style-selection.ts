import { parse, type AtRule, type ChildNode, type Container, type Node } from 'postcss'

/**
 * Written by the library build next to `styles.css`. Each output module lists the class names and data attributes its
 * code can put on elements, and each public component names the modules it starts from.
 */
export interface StyleManifest {
  hooks: string[]
  modules: Record<string, { hooks: number[]; imports: string[] }>
  components: Record<string, string[]>
  always: number[]
  externalAttributes: string[]
}

export interface StyleSelection {
  /** Whether rules that depend on this class name or data attribute stay in the selected stylesheet. */
  allows(hook: string): boolean
  /** Removes rules that only the unselected components need, keeping every remaining rule in its original order. */
  select(css: string): string
}

const groupingPseudoClasses = new Set(['is', 'where', 'matches', '-webkit-any', 'has'])

/**
 * A name hook also covers names it is a prefix of, such as Vue transition classes and indexed series classes.
 * Attribute values such as `data-scope=calendar` only match exactly.
 */
function hookSet(hooks: Iterable<string>) {
  const names = new Set(hooks)
  return (name: string) => {
    if (names.has(name)) return true
    if (name.includes('=')) return false
    for (let index = name.length - 1; index > 0; index--) {
      if (name[index] !== '-' && name[index] !== '_') continue
      if (names.has(name.slice(0, index)) || names.has(name.slice(0, index + 1))) return true
    }
    return false
  }
}

function splitList(selector: string) {
  const parts: string[] = []
  let depth = 0
  let quote = ''
  let start = 0
  for (let index = 0; index < selector.length; index++) {
    const character = selector[index]
    if (quote) {
      if (character === '\\') index++
      else if (character === quote) quote = ''
    } else if (character === '"' || character === "'") quote = character
    else if (character === '\\') index++
    else if (character === '(' || character === '[') depth++
    else if (character === ')' || character === ']') depth--
    else if (character === ',' && depth === 0) {
      parts.push(selector.slice(start, index))
      start = index + 1
    }
  }
  parts.push(selector.slice(start))
  return parts
}

function readName(selector: string, start: number) {
  let index = start
  while (index < selector.length && /[\w-]|\\/.test(selector[index]!)) index += selector[index] === '\\' ? 2 : 1
  return index
}

function closing(selector: string, start: number, open: string, close: string) {
  let depth = 0
  let quote = ''
  for (let index = start; index < selector.length; index++) {
    const character = selector[index]
    if (quote) {
      if (character === '\\') index++
      else if (character === quote) quote = ''
    } else if (character === '"' || character === "'") quote = character
    else if (character === '\\') index++
    else if (character === open) depth++
    else if (character === close && --depth === 0) return index
  }
  return selector.length - 1
}

/** Whether an attribute value satisfies a selector operator such as `^=` or `$=`. */
export function matchesOperator(operator: string, actual: string, expected: string) {
  if (operator === '^=') return actual.startsWith(expected)
  if (operator === '$=') return actual.endsWith(expected)
  if (operator === '*=') return actual.includes(expected)
  return actual === expected
}

function createMatcher(allows: (hook: string) => boolean, allowsPattern: (name: string, operator: string, value: string) => boolean) {
  function compoundMatches(selector: string): boolean {
    for (let index = 0; index < selector.length; index++) {
      const character = selector[index]
      if (character === '\\') index++
      else if (character === '.') {
        const end = readName(selector, index + 1)
        if (!allows(selector.slice(index + 1, end).replaceAll('\\', ''))) return false
        index = end - 1
      } else if (character === '[') {
        const end = closing(selector, index, '[', ']')
        const match = /^\s*(?:[\w*-]*\|)?([\w-]+)\s*(?:([~|^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]+)))?/.exec(selector.slice(index + 1, end))
        const name = match?.[1]
        const operator = match?.[2]
        const value = match?.[3] ?? match?.[4] ?? match?.[5]
        if (name && !allows(name)) return false
        if (name && operator && value !== undefined
          && !(operator === '=' ? allows(`${name}=${value}`) : allowsPattern(name, operator, value))) return false
        index = end
      } else if (character === ':') {
        const start = selector[index + 1] === ':' ? index + 2 : index + 1
        const end = readName(selector, start)
        const name = selector.slice(start, end).toLowerCase()
        index = end - 1
        if (selector[end] === '(') {
          const argumentsEnd = closing(selector, end, '(', ')')
          // Grouping pseudo-classes need one listed selector; negations and positions never add a requirement.
          if (groupingPseudoClasses.has(name) && !matches(selector.slice(end + 1, argumentsEnd))) return false
          index = argumentsEnd
        }
      }
    }
    return true
  }
  function matches(selector: string) {
    return splitList(selector).some(compoundMatches)
  }
  return matches
}

function insideKeyframes(node: ChildNode) {
  for (let parent: Node | undefined = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule' && /keyframes$/i.test((parent as AtRule).name)) return true
  }
  return false
}

function removeEmptyBlocks(container: Container) {
  for (const node of [...container.nodes ?? []]) {
    if (node.type !== 'atrule' || !node.nodes) continue
    removeEmptyBlocks(node)
    if (!node.nodes.length) node.remove()
  }
}

export function createStyleSelection(manifest: StyleManifest, components: readonly string[]): StyleSelection {
  const unknown = components.filter(name => !Object.hasOwn(manifest.components, name))
  if (unknown.length) throw new Error(`Unknown Sectile Opus components in style selection: ${unknown.join(', ')}`)

  const selected = new Set(manifest.always.map(index => manifest.hooks[index]!))
  const visited = new Set<string>()
  const pending = components.flatMap(name => manifest.components[name]!)
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    if (visited.has(file)) continue
    visited.add(file)
    const module = manifest.modules[file]
    if (!module) throw new Error(`The style manifest does not describe ${file}.`)
    for (const index of module.hooks) selected.add(manifest.hooks[index]!)
    pending.push(...module.imports)
  }

  const known = hookSet(manifest.hooks)
  const available = hookSet(selected)
  const external = new Set(manifest.externalAttributes)
  // Only names and scope values the library or its @sectile modules emit can be missing; @sectile attributes and app
  // classes stay.
  const allows = (hook: string) => {
    if (hook.startsWith('data-')) return external.has(hook) || !known(hook) || available(hook)
    if (hook.startsWith('opus-')) return !known(hook) || available(hook)
    return true
  }
  // A partial match such as `[data-scope$="-calendar"]` needs one of the values it covers. The manifest lists every value
  // that a styled pattern covers, so a pattern it knows no value for, or an operator it does not follow, keeps its rule.
  const patterns = new Map<string, boolean>()
  const allowsPattern = (name: string, operator: string, value: string) => {
    if (!['^=', '$=', '*='].includes(operator)) return true
    const key = name + operator + value
    let result = patterns.get(key)
    if (result === undefined) {
      const covered = manifest.hooks.filter(hook => hook.startsWith(`${name}=`) && matchesOperator(operator, hook.slice(name.length + 1), value))
      patterns.set(key, result = !covered.length || covered.some(hook => selected.has(hook)))
    }
    return result
  }
  const matches = createMatcher(allows, allowsPattern)

  return {
    allows,
    select(css) {
      const root = parse(css)
      root.walkRules(rule => {
        if (!insideKeyframes(rule) && !matches(rule.selector)) rule.remove()
      })
      removeEmptyBlocks(root)
      return root.toString()
    },
  }
}
