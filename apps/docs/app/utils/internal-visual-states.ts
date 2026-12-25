export const visualVariants = [
  { key: 'default', label: '기본' },
  { key: 'hover', label: '호버' },
  { key: 'active', label: '누르는 중' },
  { key: 'focus', label: '키보드 포커스' },
] as const

export type VisualVariant = typeof visualVariants[number]['key']

export interface VisualStateSnapshot {
  heading: string
  keyboardScroll: boolean
  roomy: boolean
  fill: boolean
  styleScopes: string[]
  samples: { key: VisualVariant; label: string; html: string }[]
}

export function visualStateKey(path: string) {
  return `guide-visual-states:${path}`
}

export function visualStateStylesheet(baseURL: string) {
  return `${baseURL.replace(/\/$/, '')}/_docs-interactions/styles.css`
}

const menuItem = '[role^="menuitem"][data-scope="menu"][data-part="item"]'
// Menu items acquire their roving tabindex when Sectile connects in the browser.
const focusable = `button, input:not([type=hidden]), select, textarea, a[href], [tabindex], [contenteditable=true], ${menuItem}`
const virtualScrollport = '[data-opus-virtual-scrollport], [data-scope="virtualizer"][data-part="root"]'
const pickerAnchor = ':is([data-part="anchor"]:is([data-scope^="date"], [data-scope$="-picker"]), [data-scope="time-picker"][data-part="root"])'
const calendarContent = ':is([data-scope="calendar"], [data-scope="range-calendar"])[data-part="content"]'
const inlineFileInput = '.opus-file-input[data-inline-file]'
const collection = '[role="listbox"], [role="tree"], [role="grid"], [role="treegrid"]'
const collectionItem = ':is([role="option"], [role="treeitem"], [role="gridcell"]):not([aria-selected="true"], [aria-disabled="true"], [hidden])'
const groupedControl = [
  '.opus-number-control', '.opus-quantity-control', '.opus-input--with-slots',
  '.opus-choice', '.opus-checkbox', '.opus-file-input__picker', '.opus-file-row', '.opus-navigation-rail', '[role=tablist]',
  '.opus-clearable-control--trigger', '.opus-tree-select-field',
  pickerAnchor, calendarContent, '[data-scope="feed"][data-part="item"]',
  '[data-scope][data-part=root]', '[data-opus-tabular-scroll]',
].join(',')

export const fillCard = ':is([data-scope="grid"], [data-scope="tree-grid"], [data-scope="tree-reorder"], [data-scope^="data-"], [data-scope="virtualizer"], [data-scope="window-splitter"])[data-part="root"]'
export const roomyControl = [
  fillCard, calendarContent, inlineFileInput, '.opus-file-row[data-pickable]', '.opus-navigation-rail', '.opus-switch:has(.opus-choice__description)',
  '[data-scope="toggle-group"][data-part="root"]',
  '[data-scope="multi-thumb-slider"][data-part="root"]',
  ':is([data-scope="checkbox-tree"], [data-scope="cascade-list"])[data-part="root"]',
  '.opus-stepper',
  '[data-part="anchor"]:is([data-scope="date-range"], [data-scope^="date-time"], [data-scope*="-range-picker"])',
  '[data-scope$="-range-field"][data-part="root"]',
  ':is([data-scope="transfer"], [data-scope="tree-view"], [data-scope="carousel"], [data-scope="navigation-menu"], [data-scope="tree-reorder"], [data-scope="color-picker"])[data-part="root"]',
].join(',')

export interface VisualStateSpecimen {
  root: Element
  target?: Element
  pointer?: Element
  keyboardScroll?: boolean
  states: readonly VisualVariant[]
}

export function findVisualStateSpecimen(source: HTMLElement, browser: boolean): VisualStateSpecimen | undefined {
  const targets = Array.from(source.querySelectorAll<HTMLElement | SVGElement>(focusable)).filter(element =>
    !element.closest('[hidden], [inert], [aria-hidden=true], [aria-disabled=true]')
      && !element.matches(':disabled')
      && !element.matches(virtualScrollport)
      && (!browser || element.getBoundingClientRect().width > 1),
  )
  const uploader = source.querySelector('.opus-file-row')
  const canTab = (element: HTMLElement | SVGElement) => browser
    ? element.tabIndex >= 0
    : Number(element.getAttribute('tabindex') ?? '0') >= 0
  const calendarCell = targets.find(element => canTab(element) && element.matches('[data-part="cell"]') && element.closest(calendarContent))
  const target = (uploader && targets.find(element => uploader.contains(element)))
    || (calendarCell && plainCalendarDay(calendarCell, targets))
    || targets.find(element => element.matches('[data-part="trigger"]') && element.closest(pickerAnchor))
    || targets.find(element => element.matches('.opus-navigation-rail button[aria-controls]'))
    || targets.find(element => element.matches('[data-scope="window-splitter"][data-part="handle"]'))
    || targets.find(canTab) || targets[0]
    || (!browser ? source.querySelector(collection) : undefined)
  if (target) {
    const frame = target.closest(inlineFileInput) ?? target.closest(groupedControl) ?? target.closest('svg')
    const root = frame && source.contains(frame) ? frame : target
    if (target.matches('[data-scope="feed"][data-part="item"]')) {
      return { root, target, states: ['default', 'focus'] }
    }
    const pointer = target.matches(collection) ? target.querySelector(collectionItem) ?? target : target
    return { root, target, pointer, states: ['default', 'hover', 'active', 'focus'] }
  }

  const table = source.querySelector('[data-scope="data-table"][data-part="root"]')
  const row = table?.querySelector('[data-part="row"]')
  if (table && row) return { root: table, target: row, states: ['default', 'hover'] }

  const scrollport = source.querySelector(virtualScrollport)
  if (scrollport && (!browser || scrollport.scrollHeight > scrollport.clientHeight || scrollport.scrollWidth > scrollport.clientWidth)) {
    return { root: scrollport, keyboardScroll: true, states: [] }
  }
}

// The tabbable day is usually the selected one, whose fill hides hover, press, and focus. The states show on the next
// plain day of the same month instead.
function plainCalendarDay(tabbable: HTMLElement | SVGElement, targets: readonly (HTMLElement | SVGElement)[]) {
  const content = tabbable.closest(calendarContent)
  const start = targets.indexOf(tabbable)
  const days = targets.filter(element => element.closest(calendarContent) === content
    && element.matches('[data-part="cell"]:not([aria-selected="true"], [data-outside-month])'))
  return days.find(day => targets.indexOf(day) > start) ?? days[0] ?? tabbable
}

export function markVisualInteraction(target: Element, root: Element, state: VisualVariant) {
  if (state === 'focus') {
    target.classList.add('pg-focus', 'pg-focus-visible')
    if (target.matches(menuItem)) target.setAttribute('data-highlighted', '')
  }
  for (let element: Element | null = target; element; element = element.parentElement) {
    if (state === 'hover' || state === 'active') element.classList.add('pg-hover')
    if (state === 'active') element.classList.add('pg-active')
    if (state === 'focus') {
      element.classList.add('pg-focus-within')
      element.removeAttribute('data-pointer-focus')
    }
    if (element === root) break
  }
}

export function visualStyleScopes(root: Element) {
  return new Set([root, ...root.querySelectorAll('*')].flatMap(element => element.getAttributeNames())
    .filter(name => /^data-v-[\da-f]{8}$/.test(name)))
}

export function visualExampleStyles(document: Document, scopes: ReadonlySet<string>) {
  if (!scopes.size) return ''
  const css: string[] = []
  for (const sheet of document.styleSheets) {
    if (sheet.href && new URL(sheet.href).origin !== location.origin) continue
    for (const rule of sheet.cssRules) {
      if (rule instanceof CSSStyleRule && rule.selectorText.match(/data-v-[\da-f]{8}/g)?.some(scope => scopes.has(scope))) {
        css.push(rule.cssText)
      }
    }
  }
  return css.join('\n')
}
