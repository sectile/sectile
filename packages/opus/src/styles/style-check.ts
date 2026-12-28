import { readFileSync } from 'node:fs'
import { parse as parseVue } from 'vue/compiler-sfc'
import { parse as parseCss, type Declaration, type Rule } from 'postcss'
import parseValue from 'postcss-value-parser'
import { densities, styleTokens, type StyleTokenKind } from './style-metadata.ts'
import { styleRoles, type StyleRole } from './style-roles.ts'

export interface StyleDiagnostic {
  readonly file: string
  readonly line: number
  readonly column: number
  readonly rule: string
  readonly message: string
}

export interface StyleCheckOptions {
  readonly library?: boolean
  readonly roleOwner?: boolean | ((selector: string, property: string, roles: readonly StyleRole[]) => boolean)
  readonly requireHoverMedia?: boolean
  readonly requireSharedFeedbackState?: boolean
  /** Classes whose default appearance belongs to the library. */
  readonly componentAppearanceClasses?: ReadonlySet<string>
  readonly runtimeInputs?: readonly string[]
}

const tokens = new Map<string, StyleTokenKind>(Object.values(styleTokens).map(token => [token.variable, token.kind]))
const roleSlots = (Object.keys(styleRoles) as StyleRole[]).flatMap(role => {
  const slots = styleRoles[role]
  return Object.entries(slots).map(([slot, definition]) => ({ role, slot, ...definition }))
})
const protectedProperties = new Set<string>(roleSlots.flatMap(slot => [...slot.manages]))
const roleClass = new Map(roleSlots.flatMap(slot => slot.class.split(' ').filter(Boolean).map((name: string) => [name, slot] as const)))
const appearanceProperty = /^(?:background|border|box-shadow|color|fill|filter|font|letter-spacing|line-height|opacity|outline|stroke|text-decoration)(?:-|$)/
const appearanceVariable = /^--opus-(?:color-|radius-|shadow-|font-|control-size-|[\w-]+-(?:background|border|divider|ink|radius|shadow|color|font)(?:-|$))/

/** What tokens.css states for every control. An icon also stands outside a control, where it has a size of its own. */
const controlSizeProperty = /^--opus-control-size-(?:height|font|radius|inset|padding-(?:block|inline))$/
/** The heights of every density. The usual one comes last, so that a value it has too is named after it. */
const controlHeights = new Map<string, string>([...Object.values(densities).flatMap(density => Object.entries(density) as [string, string][]),
  ...Object.entries(styleTokens).map(([name, token]): [string, string] => [name, token.defaultValue])]
  .filter(([name]) => name.startsWith('control-height-')).map(([name, height]) => [height, `--opus-${name}`]))
const heightProperty = /^(?:--opus-[\w-]*(?:height|size)|min-(?:block|inline)-size)$/

/** A role color that fills an area. A theme can make it so bright that a text or an edge in it is not seen. */
const roleFill = /^--opus-color-(accent|success|warning|danger)(?:-hover|-active)?$/
const readProperty = /^(?:color|caret-color|text-decoration(?:-color)?)$|^--opus-[\w-]*ink(?:-hover)?$/
const edgeProperty = /^(?:border|outline|stroke|column-rule|box-shadow)(?:-|$)|^--opus-[\w-]*-(?:line|border|outline|shadow)$/

/** What the base rule in interaction.css fades, so a component declares none of it again. */
const feedbackProperties = new Set(['background-color', 'color', 'border-color', 'box-shadow'])

function selectorSubject(selector: string) {
  const source = selector.replace(/:deep\(([^()]*)\)/g, ' $1').trim()
  let depth = 0
  let start = 0
  let quote = ''
  for (let index = 0; index < source.length; index++) {
    const character = source[index]!
    if (character === '\\') { index++; continue }
    if (quote) {
      if (character === quote) quote = ''
    } else if (character === "'" || character === '"') quote = character
    else if (character === '[' || character === '(') depth++
    else if (character === ']' || character === ')') depth--
    else if (!depth && /[\s>+~]/.test(character)) start = index + 1
  }
  return source.slice(start).replace(/:(?:has|not)\((?:[^()]|\([^()]*\))*\)/gi, '')
}

function matchesProperty(property: string, managed: Iterable<string>) {
  const physical = property.replace(/(^|-)inline-size/g, '$1width').replace(/(^|-)block-size/g, '$1height')
  for (const owned of managed) {
    if (property === owned || physical === owned || property.startsWith(`${owned}-`) || owned.startsWith(`${property}-`)) return true
  }
  return property === 'all'
}

function groupOf(property: string): StyleTokenKind | undefined {
  if (/(?:^color$|-color$|^fill$|^stroke$)/.test(property)) return 'color'
  if (/(?:^padding|^margin|^(?:min-|max-)?(?:width|height|block-size|inline-size)$|(?:^|-)gap$|radius$|^font-size$)/.test(property)) return 'length'
  if (property === 'font-family') return 'font'
  if (/duration$/.test(property)) return 'time'
  if (/timing-function$/.test(property)) return 'easing'
  if (/shadow$/.test(property)) return 'shadow'
  return undefined
}

const timeUnits = new Set(['s', 'ms'])
const timeFunctions = new Set(['calc', 'min', 'max', 'clamp'])

function isMotionToken(node: ReturnType<typeof parseValue>['nodes'][number]) {
  return node.type === 'function' && node.value.toLowerCase() === 'var'
    && Boolean(node.nodes[0]?.value.startsWith('--opus-motion-'))
}

/**
 * The first non-zero time written without `--opus-motion-*` in the duration of a transition or animation. Setting both
 * motion tokens to 0s must stop every Opus animation, so a length of time comes from them. A shorthand names its
 * duration first and its delay second; the delay is not a length of motion.
 */
function findMotionLiteral(nodes: ReturnType<typeof parseValue>['nodes'], longhand: boolean) {
  let durationSeen = false
  for (const node of nodes) {
    if (node.type === 'div' && node.value === ',') { durationSeen = false; continue }
    if (isMotionToken(node)) { durationSeen = true; continue }
    const unit = node.type === 'word' ? parseValue.unit(node.value) : false
    const literal = unit !== false && timeUnits.has(unit.unit.toLowerCase())
    const derived = node.type === 'function' && timeFunctions.has(node.value.toLowerCase())
    if (!literal && !derived) continue
    if (durationSeen && !longhand) continue
    durationSeen = true
    if (derived) {
      if (!parseValue.stringify(node).includes('--opus-motion-') && /\d(?:ms|s)\b/i.test(parseValue.stringify(node))) return node
    } else if (Number.parseFloat(node.value) !== 0) return node
  }
  return undefined
}

function ownership(selector: string) {
  const targets = selector.replace(/:(?:has|not)\((?:[^()]|\([^()]*\))*\)/gi, '')
  const attrs = [...targets.matchAll(/\[data-opus-style-role\s*=\s*["']?([\w-]+)/gi)].map(match => match[1])
  const classes = [...targets.matchAll(/\.([\w-]+)/g)].map(match => roleClass.get(match[1])).filter(candidate => candidate !== undefined)
  return new Set([...roleSlots.filter(slot => attrs.includes(slot.role)), ...classes])
}

export function checkStyleSource(source: string, file: string, options: StyleCheckOptions = {}): StyleDiagnostic[] {
  const diagnostics: StyleDiagnostic[] = []
  const report = (rule: string, message: string, line = 1, column = 1) => diagnostics.push({ file, line, column, rule, message })
  const appearanceClasses = options.componentAppearanceClasses
  const reportAppearance = (prop: string, line: number, column?: number) =>
    report('component-appearance', `${prop} changes component appearance. Use the library default, a public variant or an authored slot.`, line, column)

  function stylesheet(css: string, offset: number) {
    try {
      const root = parseCss(css, { from: file })
      if (options.requireHoverMedia) {
        root.walkRules(/:hover\b/i, rule => {
          for (let ancestor = rule.parent; ancestor && ancestor.type !== 'root'; ancestor = ancestor.parent) {
            if (ancestor.type === 'atrule' && ancestor.name === 'media'
              && /^\(\s*hover\s*:\s*hover\s*\)(?:\s+and\s+[^,]+)?$/i.test(ancestor.params)) return
          }
          const location = rule.source?.start
          report('hover-media', 'Place :hover selectors inside @media (hover: hover).', offset + (location?.line ?? 1), location?.column)
        })
      }
      root.walkDecls(declaration => {
        const { value } = declaration
        const prop = declaration.prop.startsWith('--') ? declaration.prop : declaration.prop.toLowerCase()
        const loc = declaration.source?.start
        const at = (rule: string, message: string) => report(rule, message, offset + (loc?.line ?? 1), loc?.column)
        const rules: string[] = []
        let inspectSubject = Boolean(appearanceClasses) && appearanceProperty.test(prop)
        let appearanceOverride = false
        for (let next = declaration.parent; next; next = next.type === 'root' ? undefined : next.parent as typeof next) {
          if (next.type !== 'rule') continue
          const rule = next as Rule
          rules.unshift(rule.selector)
          if (!inspectSubject) continue
          const subjects = rule.selectors.map(selectorSubject)
          appearanceOverride = subjects.some(subject =>
            /\[data-(?:opus-style-role|scope|part)\b/i.test(subject) ||
            [...subject.matchAll(/\.([\w-]+)/g)].some(([, name]) => appearanceClasses?.has(name!)))
          inspectSubject = !appearanceOverride && subjects.some(subject => subject.startsWith('&'))
        }
        if (appearanceClasses && (appearanceOverride || appearanceVariable.test(prop))) {
          reportAppearance(prop, offset + (loc?.line ?? 1), loc?.column)
        }
        const selector = rules.join(' ')
        if (options.requireSharedFeedbackState && /:(?:hover|active)\b/.test(selector)
          && /\[(?:aria-(?:checked|current|pressed|selected)|data-(?:opus-)?selected)\b/.test(selector)
          && /^(?:background(?:-|$)|border(?:-|$)|box-shadow$|color$)/.test(prop)) {
          at('feedback-state', 'Use :--opus-feedback-suppressed for selection state in hover and active surface styles.')
        }
        if (options.library && (prop === 'transition' || prop === 'transition-property')
          && !(file.replaceAll('\\', '/').endsWith('styles/interaction.css') && selector.startsWith(':where(a[href]'))) {
          const nodes = parseValue(value).nodes
          const shared = nodes.some(node => node.type === 'function' && node.value.toLowerCase() === 'var'
            && node.nodes[0]?.value.toLowerCase() === '--opus-transition-feedback')
          // A shorthand may name its property anywhere among its words. Any own transition replaces the base one, so a
          // list that names a feedback property without the shared definition drops the fade of the others.
          const named = nodes.some(node => node.type === 'word' && feedbackProperties.has(node.value.toLowerCase()))
          if (named && !shared) {
            at('feedback-transition', 'Fill, ink, border and shadow fade from the base rule in interaction.css. Remove this, or add var(--opus-transition-feedback) to the list when the element also needs its own transition.')
          }
          // The shared definition alone repeats the base rule. An important one overrides other transitions on purpose,
          // and a part the base rule cannot reach (another pseudo-element, a slotted or deep child) still needs it.
          const alone = nodes.filter(node => node.type !== 'space' && node.type !== 'comment').length === 1 && shared
          const unreached = /::(?!before\b|after\b)|:(?:deep|slotted|global)\(/i.test(selector)
          // Only an element the base rule selects repeats it; an application's own element uses the definition rightly.
          const parent = declaration.parent?.type === 'rule' ? declaration.parent as Rule : undefined
          const covered = parent?.selectors.map(selectorSubject).every(subject =>
            /\.opus-|\[(?:data-scope|data-part|data-opus-style-role|role|tabindex)\b|(?:^|[\s>+~(,])(?:a|button|summary|input|select|textarea)(?=$|[^\w-])/i.test(subject)) ?? false
          if (alone && covered && !declaration.important && !unreached) {
            at('redundant-feedback-transition', 'The base rule in interaction.css already fades fill, ink, border and shadow here. Remove this declaration.')
          }
        }
        // A place that is chosen in a list is neutral, and the one where the reader is has the accent, wherever it is shown.
        const parentRule = declaration.parent?.type === 'rule' ? declaration.parent as Rule : undefined
        if (options.library && !appearanceClasses && /^background(?:-color)?$/.test(prop) && /--opus-color-selected\b/.test(value)
          && parentRule?.selectors.some(text => /\[aria-current(?!\s*=\s*["']?date)/i.test(text.replace(/\[aria-current\s*=\s*["']?false["']?\]/gi, '')))) {
          at('current-place', 'The current place takes var(--opus-color-accent-soft) with var(--opus-color-accent-ink). The neutral ground marks a chosen row and an open branch.')
        }
        // A ring outside its element is cut where something around the element clips it.
        if (options.library && !appearanceClasses) {
          const inside = (text: string) => /^(?:var\(--opus-focus-ring-(?:mark-)?offset\)|calc\(-1 \* .+\)|-[\d.]+\w+)$/i.test(text.trim())
          const offsets = declaration.parent?.nodes.filter((node): node is Declaration => node.type === 'decl' && node.prop.toLowerCase() === 'outline-offset') ?? []
          if (prop === 'outline-offset' && !inside(value) || prop === 'outline' && /--opus-focus-ring-width\b/.test(value) && !offsets.length) {
            at('ring-inside', 'A focus ring stays inside its element. Give outline-offset var(--opus-focus-ring-offset), or var(--opus-focus-ring-mark-offset) for a mark or a thumb.')
          }
        }
        // OverflowText and a table show the rest of a cut text on hover and focus. The time with a day period is shown over
        // its input, which the focus reveals. Anywhere else the rest would be lost.
        if (options.library && !appearanceClasses && prop === 'text-overflow' && /\bellipsis\b/i.test(value)
          && !/(?:^|\/)(?:overflow-text\/UIOverflowText\.vue|styles\/tabular\.css)$/.test(file.replaceAll('\\', '/'))
          && !selector.startsWith('.opus-temporal-period-input__value')) {
          at('cut-text', 'An ellipsis hides the rest of a text. Show the text with UIOverflowText, which reveals it, or let it wrap.')
        }
        // Sources that arrange components of the library, as the documentation does, lay out their own elements.
        if (options.library && !appearanceClasses && prop === 'inline-size') {
          const beside = (name: string, matches: (text: string) => boolean) => declaration.parent?.nodes.some(node =>
            node.type === 'decl' && node.prop.toLowerCase() === name && matches(node.value.trim())) ?? false
          // A percentage maximum does not lower the least width an auto grid track gives the element, so the pair overflows it.
          if (/^(?:[\d.]+(?:rem|em|px|ch)|var\([^%]*\))$/i.test(value.trim()) && beside('max-inline-size', text => text === '100%')) {
            at('preferred-width', `inline-size: ${value} cannot shrink in a grid track. A control that stacks its parts sets --opus-preferred-width and joins the rule for it in tokens.css.`)
          }
          // Safari before 17 contains the size without the stated one, so a container that fits its content gives it no width.
          if (/^min\(\s*100%/i.test(value.trim()) && beside('contain-intrinsic-inline-size', () => true)) {
            at('preferred-width', `inline-size: ${value} is no width in Safari before 17, which has no contain-intrinsic-inline-size. Write var(--opus-available-inline-size) in place of 100%.`)
          }
        }
        // The stated size of a contained element is also its least one, so an element around it cannot be narrower.
        if (options.library && !appearanceClasses && prop === 'contain-intrinsic-inline-size' && !value.includes('100cqi')) {
          at('preferred-width', `${prop}: ${value} makes a narrow column as wide as this. Write min(${value}, 100cqi), or set --opus-preferred-width where the parts are stacked.`)
        }
        if (options.library && /^(?:transition|animation)(?:-duration)?$/.test(prop)) {
          const literal = findMotionLiteral(parseValue(value).nodes, prop.endsWith('-duration'))
          if (literal) {
            at('motion-duration', `${parseValue.stringify(literal)} is a fixed length of motion. Take it from var(--opus-motion-standard) or var(--opus-motion-fast), for example calc(var(--opus-motion-standard) * 4), so that setting them to 0s stops it.`)
          }
        }
        // Everything below an element inherits what it declares, so a token that one component changes for itself would
        // change every other component in its content.
        if (options.library && !appearanceClasses && tokens.has(prop) && !/^(?::root|\[data-opus-theme\])(?:,\s*(?::root|\[data-opus-theme\]))*$/.test(selector)) {
          at('theme-token', `Only a theme sets ${prop}. Give the component a property of its own; a frame states its own with --opus-own-frame-*.`)
        }
        const slots = ownership(selector)
        const owner = typeof options.roleOwner === 'function'
          ? options.roleOwner(selector, prop, [...new Set([...slots].map(slot => slot.role))])
          : options.roleOwner
        if (!owner && prop.startsWith('--opus-') && (!options.library || prop.startsWith('--opus-button-'))) {
          at('reserved-variable', `${prop} is owned by Sectile Opus. Set theme tokens with defineTheme.`)
        }
        const owned = [...slots].some(slot => matchesProperty(prop, slot.manages))
        const ambiguous = /:deep\(|:global\(|::v-deep|\[data-(?:scope|part)\b|(?:^|[\s>+~,(])(?:button|input|select|textarea|\*)(?=$|[^\w-])/i.test(selector)
        if (!owner && (owned || (!options.library && ambiguous && matchesProperty(prop, protectedProperties)))) {
          at('owned-property', `${prop} can affect a managed role. Bind a variant or style a local slot or wrapper.`)
        }
        const group = groupOf(prop)
        const parsedValue = parseValue(value)
        const singleValue = parsedValue.nodes.filter(node => node.type !== 'space' && node.type !== 'comment').length === 1
        // A height written out, or a second value for the size of a control, stays behind when the scale changes.
        if (options.library && !appearanceClasses) {
          parsedValue.walk((node) => {
            const height = node.type === 'word' && heightProperty.test(prop) ? controlHeights.get(node.value.toLowerCase()) : undefined
            if (height) at('control-size', `${node.value} is the height of a control. Take it from var(${height}), or from var(--opus-control-size-height) inside a control.`)
            if (node.type === 'function' && node.value.toLowerCase() === 'var' && controlSizeProperty.test(node.nodes[0]?.value ?? '')
              && node.nodes.some(term => term.type === 'div' && term.value === ',')) {
              at('control-size', `${node.nodes[0]!.value} has a value everywhere, which tokens.css states. A fallback here is a second default.`)
            }
          })
        }
        // Three weights tell a text from another. A number written out stays behind when a theme changes them.
        if (options.library && !appearanceClasses && (prop === 'font' || prop === 'font-weight')
          && !/^(?:inherit|unset|var\(--opus-font-weight-[a-z]+\)(?:\s|$))/i.test(value.trim())) {
          at('font-weight', `${prop}: ${value} writes a weight of its own. Start with var(--opus-font-weight-regular), -medium or -semibold, or inherit it.`)
        }
        // The size of a text says what the text is, and the density sets it. A length of its own is none of the four.
        if (options.library && !appearanceClasses && (prop === 'font' || prop === 'font-size')
          && parsedValue.nodes.some(node => node.type === 'word' && /^[\d.]+(?:rem|px|pt)$/i.test(node.value))) {
          at('font-size', `${prop}: ${value} writes a text size of its own. Take var(--opus-font-size-caption), -body, -title or -heading, or var(--opus-control-size-font) in a control.`)
        }
        // The height of a row comes from its size. A padding from the scale of spaces makes it higher than that when its text grows.
        const beside = declaration.parent?.nodes ?? []
        if (options.library && !appearanceClasses && /^padding(?:-block(?:-start|-end)?)?$/.test(prop)
          && beside.some(node => node.type === 'decl' && node.prop === 'min-block-size' && /--opus-(?:control-size|option-row)-height/.test(node.value))) {
          const words = parsedValue.nodes.filter(node => node.type !== 'space' && node.type !== 'comment').map(node => parseValue.stringify(node))
          const above = prop === 'padding' ? [words[0], words[2]] : words
          if (above.some(word => /^var\(--opus-space-/.test(word ?? ''))) {
            at('control-size', `${prop}: ${value} adds to the height of the size. Above and below take var(--opus-control-size-inset).`)
          }
        }
        // One rule colors the hint of every control. A second one leaves the controls that it does not name behind.
        if (options.library && !appearanceClasses && value.includes('--opus-color-placeholder')
          && !file.replaceAll('\\', '/').endsWith('styles/input-state.css')) {
          at('hint-color', 'input-state.css colors every hint. Remove this, and give a part that Sectile does not mark the opus-placeholder class.')
        }
        const drawn = readProperty.test(prop) ? 'ink' : edgeProperty.test(prop) ? 'line' : undefined
        if (options.library && drawn) {
          parsedValue.walk((node) => {
            const role = node.type === 'word' ? roleFill.exec(node.value)?.[1] : undefined
            if (role) at('color-role', `${node.value} fills an area. For ${prop} take var(--opus-color-${role}-${drawn}), which stays visible when a theme has a bright ${role} color.`)
          })
        }
        // A solid fill is seen by its label or by its edge. A mark without them is drawn in the line color.
        if (options.library && /^background(?:-color)?$/.test(prop)) {
          const solid = /^var\(\s*(?:--[\w-]+\s*,\s*var\(\s*)?(--opus-color-[\w-]+)\s*\)*$/.exec(value.trim())?.[1]
          const role = solid && roleFill.exec(solid)?.[1]
          const seen = role && declaration.parent?.nodes.some(node => node.type === 'decl'
            && (node.prop === 'color' ? node.value.includes(`--opus-color-on-${role}`) : edgeProperty.test(node.prop) && node.value.includes('-line')))
          if (role && !seen) {
            at('color-role', `${solid} alone can disappear on the surface. Draw a mark with var(--opus-color-${role}-line), or give the area var(--opus-color-on-${role}) as its color or an edge in the line color.`)
          }
        }
        let usesPublicToken = false
        parsedValue.walk((node, index, siblings) => {
          if (node.type !== 'function') return
          if (node.value === 'v-bind' && (owned || !options.library && matchesProperty(prop, protectedProperties))) {
            at('dynamic-style', `Use a declared style token or named runtime input for ${prop}.`)
          }
          if (node.value.toLowerCase() !== 'var') return
          const token = node.nodes.find(term => term.type !== 'space' && term.type !== 'comment')
          if (token?.type !== 'word' || !token.value.startsWith('--opus-')) return
          usesPublicToken = true
          const name = token.value
          const kind = tokens.get(name)
          if (!kind && !options.library) at('unknown-token', `${name} is not a public style token.`)
          const shadowTerm = group === 'shadow' && !singleValue && (kind === 'color' || kind === 'length')
          const multiplier = group === 'length' && kind === 'number' && siblings
            .slice(Math.max(0, index - 2), index + 3).some(term => term.type === 'word' && term.value === '*')
          if (group && kind && group !== kind && !shadowTerm && !multiplier) {
            at('token-kind', `${name} is a ${kind} token. ${prop} expects ${group}.`)
          }
        })
        if (!options.library && !owner && group === 'color' && !usesPublicToken
          && !/^(?:transparent|currentcolor|inherit|initial|unset|canvastext|canvas)$/i.test(value.trim())) {
          at('style-token', `Use a public color token for ${prop}.`)
        }
      })
    } catch (error) {
      if (!(error instanceof Error)) throw error
      const location = error as Error & { line?: number; column?: number }
      report('css-parse', location.message, offset + (location.line ?? 1), location.column ?? 1)
    }
  }

  if (file.endsWith('.css')) {
    stylesheet(source, 0)
  } else if (file.endsWith('.vue')) {
    const { descriptor } = parseVue(source, { filename: file })
    for (const block of descriptor.styles) {
      if (block.src) continue
      stylesheet(block.content, block.loc.start.line - 1)
    }
    function visit(node: NonNullable<typeof descriptor.template>['ast'] | { type: number; loc?: unknown }) {
      if (!node) return
      if ('props' in node && Array.isArray(node.props)) {
        for (const prop of node.props) {
          const line = prop.loc.start.line
          const column = prop.loc.start.column
          if (appearanceClasses && options.library && prop.type === 6 && prop.name === 'style' && prop.value) {
            stylesheet(`* { ${prop.value.content} }`, line - 1)
          }
          if (appearanceClasses && prop.type === 7 && prop.name === 'bind' && prop.arg?.content === 'style'
            && prop.exp?.type === 4 && prop.exp.ast?.type === 'ObjectExpression') {
            for (const entry of prop.exp.ast.properties) {
              if (entry.type === 'SpreadElement' || entry.key.type !== 'StringLiteral') continue
              if (appearanceVariable.test(entry.key.value)) reportAppearance(entry.key.value, line, column)
            }
          }
          if (options.library || prop.type === 7 && prop.name !== 'bind') continue
          const names = [prop.type === 6 ? prop.name : prop.arg?.content]
          const binding = prop.type === 7 && !prop.arg && prop.exp?.type === 4 ? prop.exp.ast : undefined
          if (binding && binding.type === 'ObjectExpression') {
            for (const entry of binding.properties) {
              if (entry.type === 'SpreadElement') continue
              if (entry.key.type === 'StringLiteral') names.push(entry.key.value)
              else if (!entry.computed && entry.key.type === 'Identifier') names.push(entry.key.name)
            }
          }
          const attributes = new Set(names.flatMap(name => name?.toLowerCase() ?? []))
          for (const name of attributes) {
            if (/^data-(?:opus-style-(?:role|slot|local)|scope|part)$/.test(name)) {
              report('reserved-marker', `Bind a style recipe to supply ${name}.`, line, column)
            }
          }
          if (!attributes.has('style')) continue
          if (prop.type === 6 && prop.value) stylesheet(`* { ${prop.value.content} }`, line - 1)
          else if (prop.type === 7 && !options.runtimeInputs?.includes(prop.exp?.content ?? '')) {
            report('dynamic-style', 'Use a local slot or declare the runtime style input.', line, column)
          }
        }
      }
      if ('children' in node && Array.isArray(node.children)) {
        for (const child of node.children) visit(child)
      }
    }
    if (descriptor.template?.ast) visit(descriptor.template.ast)
  }
  return diagnostics
}

export function checkStyleFiles(files: Iterable<string>, options: StyleCheckOptions = {}): StyleDiagnostic[] {
  return [...files].flatMap(file => checkStyleSource(readFileSync(file, 'utf8'), file, options))
}
