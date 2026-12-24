import { createDataGridComponents } from '@sectile/vue/data-grid'
import { createDataTableComponents } from '@sectile/vue/data-table'
import { createDataTreeGridComponents } from '@sectile/vue/data-tree-grid'
import { bindTabularMergedHighlight, bindTabularOverflowReveal } from './tabular.connection'
import { defineComponent, getCurrentInstance, h, mergeProps, onBeforeUnmount, onMounted, onUpdated, provide, shallowRef, useId, type Component, type PropType, type VNode } from 'vue'
import UIButton from '../button/UIButton.vue'
import { hasCustomControlContent, usesAsChild } from '../shared/control.attributes'
import { useMessages } from '../shared/opus.messages'
import UICheckboxBox from '../selection/UICheckboxBox.vue'
import UITabularColumnAction from './UITabularColumnAction.vue'
import { tabularEditorPartsKey, type TabularEditorParts } from './tabular.editing'
import { readSort, registerFilterRoot, type TabularFilterController } from './tabular.query'
import { tabularMessages, type TabularMessages } from './tabular.messages'
/**
 * The presentation props of a styled root: `lines` draws the lines between `rows` (the default), `columns`, both
 * (`grid`) or `none`; `framed` set to false removes the outer border; `density` `compact` tightens the cells;
 * `striped` shades every other row; `overflow` `wrap` lets every cell wrap its text.
 */
interface TabularRootPresentationProps {
  readonly lines?: 'rows' | 'columns' | 'grid' | 'none' | undefined
  readonly framed?: boolean | undefined
  readonly density?: 'comfortable' | 'compact' | undefined
  readonly striped?: boolean | undefined
  readonly overflow?: 'ellipsis' | 'wrap' | undefined
}

// Use this alias explicitly on public exports to retain the original part declaration in the generated types.
type WithRootPresentation<Root> = Root extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Omit<Instance, '$props'> & { $props: Props & TabularRootPresentationProps }
    : Root
  : Root

/**
 * A suite whose root takes the Opus presentation props. Column headers and cells stay the parts themselves, with
 * no component of Opus around each one: a table renders thousands of them, so they take the presentation
 * attributes directly (`data-opus-tabular-align`, `-numeric`, `-primary`, `-overflow` and, on a DataTreeGrid
 * cell, `data-opus-tree-column`).
 */
type PresentedSuite<Suite extends { readonly Root: unknown }> = Omit<Suite, 'Root'> & { readonly Root: WithRootPresentation<Suite['Root']> }

/**
 * The Provider also hands the grid's editing parts to the Opus editors rendered under it, so an editor needs
 * no suite of its own: `UITabularTextEditor` and the others read them from here.
 */
function provideEditorParts<Part extends Component>(Provider: Part, suite: Pick<TabularEditorParts, 'Editor' | 'EditorError'>, editorTabIndex: TabularEditorParts['editorTabIndex']): Part {
  const editing: TabularEditorParts = Object.freeze({ Editor: suite.Editor, EditorError: suite.EditorError, editorTabIndex })
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      provide(tabularEditorPartsKey, editing)
      return () => h(Provider, attrs, slots)
    },
  }) as unknown as Part
}

function styleSelectionControl<Part extends Component>(Control: Part, tag: 'input' | 'button'): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => {
        if (
          usesAsChild(attrs) ||
          (attrs['as'] != null && attrs['as'] !== tag) ||
          (tag === 'button' && slots['default'])
        ) {
          return h(Control, attrs, slots)
        }

        // Sectile retains the original control for keyboard interaction and form submission.
        return h(UICheckboxBox, null, {
          control: () => h(Control, mergeProps(attrs, { class: 'opus-checkbox__control' }), slots),
        })
      }
    },
  }) as unknown as Part
}

/**
 * The trigger shows the place of its column among several sort rules and describes it for assistive
 * technology ("2nd sort, descending"). Tabular owns the rules; this only reads them, and only while two or
 * more columns sort the rows, so a single sort stays as quiet as before.
 */
function styleSortTrigger<Part extends Component>(Trigger: Part, controller: { readonly snapshot: { readonly value: unknown } }): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const messages = useMessages('tabular', tabularMessages)
      const descriptionID = useId()
      return () => {
        const { valueKind: camel, 'value-kind': kebab, ...triggerAttrs } = attrs
        const valueKind = camel ?? kebab
        if (hasCustomControlContent(attrs, slots) || (attrs['as'] != null && attrs['as'] !== 'button')) {
          return h(Trigger, triggerAttrs, slots)
        }
        const label = String(attrs['aria-label'] ?? attrs['title'] ?? messages.value.sort(String(attrs['column'])))
        const rules = readSort(controller.snapshot.value)
        const index = rules.length < 2 ? -1 : rules.findIndex(rule => rule.columnID === attrs['column'])
        const rule = index < 0 ? null : rules[index]!
        const description = rule === null ? null : { id: descriptionID, text: messages.value.sortDescription({ position: index + 1, direction: rule.direction }) }
        const describedBy = [attrs['aria-describedby'], description?.id].filter(Boolean).join(' ')
        return h(Trigger, { ...triggerAttrs, ...describedBy === '' ? {} : { 'aria-describedby': describedBy }, asChild: true },
          () => h(UITabularColumnAction, { kind: 'sort', label, ...valueKind === undefined ? {} : { valueKind: valueKind as 'text' | 'number' | 'date' }, priority: rule === null ? null : index + 1, description }))
      }
    },
  }) as unknown as Part
}


/** The words of one settled load; loading and ready-with-no-news statuses stay silent. */
function announceLoad(messages: TabularMessages, announcement: { readonly status: string; readonly matchingLeafCount: { readonly kind: string; readonly value?: number }; readonly loadedRowCount: number }): string | null {
  switch (announcement.status) {
    case 'ready': return announcement.matchingLeafCount.kind === 'known'
      ? messages.results({ count: announcement.matchingLeafCount.value ?? 0 }) : messages.loadedRows({ count: announcement.loadedRowCount })
    case 'empty-no-data': return messages.noData
    case 'empty-no-matches': return messages.noMatches
    case 'error-initial': case 'error-refetch': return messages.loadFailed
    default: return null
  }
}

const warnedAboutSpanHeights = new WeakSet<Element>()

/**
 * A merged cell of a grid is as tall as `--opus-tabular-cell-height` times the rows it spans, so it fits only
 * rows that are all one height. Wrapped content, a taller editor or a detail row makes rows differ, and the
 * merged cell then misses their edges; this says so once per table, in development and production alike, because the
 * cause is in the author's content rather than in a state Tabular could repair.
 */
function warnAboutSpanHeights(root: unknown) {
  if (!(root instanceof Element) || warnedAboutSpanHeights.has(root)) return
  const owners = root.querySelectorAll('[data-row-span]')
  const limit = Math.min(owners.length, 50)
  for (let index = 0; index < limit; index += 1) {
    const owner = owners.item(index)
    const span = Number(owner.getAttribute('data-row-span'))
    const first = owner.closest('[data-part="row"]')
    if (!first || !(span > 1)) continue
    const expected = first.getBoundingClientRect().height
    for (let covered = first.nextElementSibling, left = span - 1; covered && left > 0; covered = covered.nextElementSibling, left -= 1) {
      if (Math.abs(covered.getBoundingClientRect().height - expected) > 1) {
        warnedAboutSpanHeights.add(root)
        console.warn('[Opus] A merged cell spans rows of different heights, so it will not line up with them. Keep the rows it covers one height (no wrapping, no taller content), or use a table.')
        return
      }
    }
  }
}

/**
 * The root keeps a polite live region unless the author supplies their own `announce`. It also projects the
 * presentation props to attributes: `data-opus-tabular-lines` (`columns`, `grid` or `none`; `rows` is the
 * default), `-framed="false"`, `-density="compact"`, `-striped` and `-overflow="wrap"` (cells and headers keep
 * one line and cut off long text with an ellipsis unless a table or a column asks to wrap).
 *
 * A template ref on the styled root reaches exactly what the root it styles exposes, read from that root as it
 * stands, so a table has no cursor methods to focus or reveal with and the two cannot drift apart.
 */
function styleRoot<Part extends Component>(Root: Part): WithRootPresentation<Part> {
  const reach = (root: { value: Record<string, unknown> | null }) => {
    const exposes = (name: string | symbol): name is string => typeof name === 'string' && root.value !== null && Object.keys(root.value).includes(name)
    // A name the root does not expose is the target's own, such as the `__v_skip` that `markRaw` defines there.
    return new Proxy({} as Record<string, unknown>, {
      get: (target, name) => exposes(name) ? root.value?.[name] : Reflect.get(target, name),
      has: (target, name) => exposes(name) || Reflect.has(target, name),
      ownKeys: () => root.value === null ? [] : Object.keys(root.value),
      getOwnPropertyDescriptor: (_, name) => exposes(name) ? { enumerable: true, configurable: true, get: () => root.value?.[name] } : undefined,
    })
  }
  return defineComponent({
    inheritAttrs: false,
    props: {
      lines: String as PropType<'rows' | 'columns' | 'grid' | 'none'>,
      framed: { type: Boolean, default: undefined },
      density: String as PropType<'comfortable' | 'compact'>,
      striped: { type: Boolean, default: undefined },
      overflow: String as PropType<'ellipsis' | 'wrap'>,
    },
    setup(props, { attrs, expose, slots }) {
      const messages = useMessages('tabular', tabularMessages)
      const instance = getCurrentInstance()
      const root = shallowRef<Record<string, unknown> | null>(null)
      expose(reach(root))
      let unbindReveal: (() => void) | undefined
      let unbindHighlight: (() => void) | undefined
      let unregisterRoot: (() => void) | undefined
      onMounted(() => {
        const element = instance?.vnode.el
        warnAboutSpanHeights(element)
        if (element instanceof Element) {
          unbindReveal = bindTabularOverflowReveal(element)
          unbindHighlight = bindTabularMergedHighlight(element)
          // The filter summary finds the filter buttons of this table, whichever component renders them.
          const controller = root.value?.['controller']
          if (controller !== undefined && controller !== null) unregisterRoot = registerFilterRoot(controller as TabularFilterController, element)
        }
      })
      onBeforeUnmount(() => { unbindReveal?.(); unbindHighlight?.(); unregisterRoot?.() })
      onUpdated(() => warnAboutSpanHeights(instance?.vnode.el))
      const announce = (announcement: Parameters<typeof announceLoad>[1]) => announceLoad(messages.value, announcement)
      const announceColumnMove = (announcement: { readonly label: string; readonly position: number; readonly count: number }) => messages.value.columnMoved(announcement)
      const announceSelection = ({ change, count }: { readonly change: 'select' | 'deselect' | 'all-matching' | 'clear', readonly count: { readonly kind: string, readonly value?: number } }) => {
        const known = count.kind === 'known' ? count.value ?? 0 : null
        switch (change) {
          case 'select': return messages.value.rowsSelected({ count: known ?? 0 })
          case 'deselect': return messages.value.rowsDeselected({ count: known ?? 0 })
          case 'all-matching': return messages.value.allMatchingSelected({ count: known })
          default: return messages.value.selectionCleared
        }
      }
      const announceCommitFailure = ({ count }: { readonly count: number }) => messages.value.commitFailed({ count })
      const announceEditReverted = () => messages.value.editReverted
      return () => h(Root, {
        ref: root,
        announce, announceColumnMove, announceSelection, announceCommitFailure, announceEditReverted,
        ...props.lines === undefined || props.lines === 'rows' ? {} : { 'data-opus-tabular-lines': props.lines },
        ...props.framed === false ? { 'data-opus-tabular-framed': 'false' } : {},
        ...props.density === 'compact' ? { 'data-opus-tabular-density': 'compact' } : {},
        ...props.striped ? { 'data-opus-tabular-striped': '' } : {},
        ...props.overflow === 'wrap' ? { 'data-opus-tabular-overflow': 'wrap' } : {},
        ...attrs,
      }, slots)
    },
  }) as unknown as WithRootPresentation<Part>
}

type StatusScope = { readonly status: string, readonly error?: unknown, readonly retryable?: boolean, retry?: () => void }

/**
 * The columns the header occupies, so a status cell spans exactly them; null while there is no header.
 * A cell with a row span still occupies its columns in the rows it reaches, so the widest row counts
 * its own cells plus those carried down from above.
 */
function headerColumnCount(row: Element): number | null {
  const header = row.closest('table')?.tHead
  if (!header) return null
  const carried: Array<{ readonly end: number, readonly span: number }> = []
  let widest = 0
  for (let index = 0; index < header.rows.length; index += 1) {
    let width = 0
    for (const entry of carried) if (entry.end > index) width += entry.span
    for (const cell of Array.from(header.rows.item(index)!.cells)) {
      width += cell.colSpan
      if (cell.rowSpan > 1) carried.push({ end: index + cell.rowSpan, span: cell.colSpan })
    }
    if (width > widest) widest = width
  }
  return widest > 0 ? widest : null
}

const TABULAR_ROOT = '[data-part="root"][data-scope^="data-"]'

/** The header of the table a status row stands in: not the header of a table nested in one of its rows. */
function headerOf(element: Element): Element | null {
  const root = element.closest(TABULAR_ROOT)
  if (root === null) return null
  for (const header of root.querySelectorAll('[data-part="header"][data-scope^="data-"]')) {
    if (header.closest(TABULAR_ROOT) === root) return header
  }
  return null
}

/**
 * Keeps the block size of the sticky header on a status row while it stands, so the row sticks right below a
 * header of several rows or wrapped titles instead of under it. The offset follows the header's size until the
 * returned function stops it, which also gives the row back to the one-row offset of the stylesheet. A header
 * that leaves the page tells the observer that watches it, and then `lost` finds the header that stands. A header
 * that first appears while a row stands, with no render of the body after it, has nothing to observe, so the
 * stylesheet's one-row offset applies until the body renders again.
 */
function followHeader(element: HTMLElement, header: Element, lost: () => void): () => void {
  const write = () => element.style.setProperty('--opus-tabular-notice-top', `${header.getBoundingClientRect().height}px`)
  write()
  const stop = () => element.style.removeProperty('--opus-tabular-notice-top')
  if (typeof ResizeObserver === 'undefined') return stop
  const observer = new ResizeObserver(() => { if (header.isConnected) write(); else lost() })
  observer.observe(header)
  return () => { observer.disconnect(); stop() }
}

/**
 * Loading, empty and failed bodies as one full-width row. A table row spans the header's columns, with a
 * colspan larger than any table has until the header is known (server rendering); a grid row is a single
 * cell.
 */
function styleBody<Part extends Component>(Body: Part, table: boolean): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const messages = useMessages('tabular', tabularMessages)
      // The row the status stands for is the one after the header rows. Another row of the notice kind (a
      // refresh that failed above kept rows) leaves its index to the row it sits above.
      const placeRow = (element: unknown, indexed: boolean) => {
        if (!(element instanceof Element)) return
        const count = headerColumnCount(element)
        const cell = element.firstElementChild
        if (count !== null && cell instanceof HTMLTableCellElement && cell.colSpan !== count) cell.colSpan = count
        // The connection writes the root's column count and the header rows' indexes after the first render.
        queueMicrotask(() => {
          const root = element.closest('[data-part="root"]')
          if (root === null || !element.isConnected) return
          if (indexed) {
            let headerRows = 0
            for (const header of Array.from(root.querySelectorAll('[data-part="header-row"]'))) {
              headerRows = Math.max(headerRows, Number(header.getAttribute('aria-rowindex')) || headerRows + 1)
            }
            element.setAttribute('aria-rowindex', String(headerRows + 1))
          } else {
            // The element is reused between the kinds, and a notice above kept rows has no index of its own.
            element.removeAttribute('aria-rowindex')
          }
          if (!table && cell !== null) {
            const columns = Number(root.getAttribute('aria-colcount'))
            cell.setAttribute('aria-colindex', '1')
            if (columns > 1) cell.setAttribute('aria-colspan', String(columns))
          }
        })
      }
      // A body renders at most one status row, and the element is reused between its kinds, so one ref made once
      // keeps one observer: a render that keeps the row and its header keeps the observer, and a row that goes, a
      // header that is replaced or the body's unmount lets it go.
      let statusIndexed = true
      let unmounted = false
      let followed: { element: HTMLElement, header: Element, stop: () => void } | null = null
      const release = () => { followed?.stop(); followed = null }
      const follow = (element: HTMLElement) => {
        // A follow that stands on a header still in the page needs no lookup.
        if (followed?.element === element && followed.header.isConnected) return
        const header = headerOf(element)
        if (followed?.element === element && followed.header === header) return
        release()
        if (header !== null) followed = { element, header, stop: followHeader(element, header, () => { if (!unmounted && element.isConnected && attrs['virtual'] !== undefined) follow(element) }) }
      }
      const statusRef = (element: unknown) => {
        placeRow(element, statusIndexed)
        if (attrs['virtual'] === undefined || !(element instanceof HTMLElement)) return release()
        follow(element)
        // The ref runs while the table is patched: the first time before it is in the page, and when the header is
        // replaced in the same patch, before the new one stands. The header is looked up again once the patch is
        // done. A header replaced on its own is found through its observer.
        queueMicrotask(() => {
          if (unmounted || !element.isConnected) return
          if (attrs['virtual'] === undefined) release()
          else follow(element)
        })
      }
      onBeforeUnmount(() => { unmounted = true; release() })
      const row = (kind: string, content: string | (VNode | null)[], indexed = true) => {
        statusIndexed = indexed
        const inner = h('div', { class: 'opus-tabular-status__content' }, content)
        // A body bound to a window renders only the rows near the scroll position, and its notice stands at the start
        // of an extent that can be millions of pixels tall; the mark lets the notice follow the scrollport.
        const windowed = attrs['virtual'] === undefined ? {} : { 'data-opus-tabular-virtual': '' }
        return table
          ? h('tr', { class: 'opus-tabular-status', 'data-opus-tabular-status': kind, ...windowed, ref: statusRef }, h('td', { class: 'opus-tabular-status__cell', colspan: 1000 }, [inner]))
          : h('div', { class: 'opus-tabular-status', 'data-opus-tabular-status': kind, ...windowed, role: 'row', ref: statusRef }, h('div', { class: 'opus-tabular-status__cell', role: 'gridcell' }, [inner]))
      }
      const emptyText = (status: string) => status === 'empty-no-matches' ? messages.value.noMatches
        : status === 'not-loaded' ? messages.value.notLoaded : messages.value.noData
      return () => h(Body, attrs, {
        loading: () => row('loading', messages.value.loading),
        empty: ({ status }: StatusScope) => row(status, emptyText(status)),
        error: ({ retryable, retry, status }: StatusScope) => row('error', [
          h('span', { role: 'alert' }, messages.value.loadFailed),
          retryable !== false && retry ? h(UIButton, { size: 'sm', variant: 'soft', onClick: retry }, () => messages.value.retry) : null,
        ], status !== 'error-refetch'),
        // One unloaded range of a window: placeholder rows that are as tall as the rows they stand for.
        gap: () => h('div', { class: 'opus-tabular-gap', 'aria-hidden': 'true' }),
        ...slots,
      })
    },
  }) as unknown as Part
}

// The Vue factory returns one suite per controller, and its parts reject another
// controller's Provider. Styling each suite once keeps the same identity per controller.
const styledSuites = new WeakMap<object, object>()
function styled<Suite extends object, Styled extends object>(suite: Suite, style: () => Styled): Styled {
  const cached = styledSuites.get(suite)
  if (cached) return cached as Styled
  const parts = Object.freeze(style())
  styledSuites.set(suite, parts)
  return parts
}

export function createUIDataTableComponents<Leaf extends object, Group extends object>(
  controller: Parameters<typeof createDataTableComponents<Leaf, Group>>[0],
): PresentedSuite<ReturnType<typeof createDataTableComponents<Leaf, Group>>> {
  const parts = createDataTableComponents(controller)
  return styled(parts, () => ({
    ...parts,
    Provider: provideEditorParts(parts.Provider, parts, 0),
    Root: styleRoot(parts.Root),
    Body: styleBody(parts.Body, true),
    SortTrigger: styleSortTrigger(parts.SortTrigger, controller),
    SelectionControl: styleSelectionControl(parts.SelectionControl, 'input'),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, 'button'),
  }))
}

export function createUIDataGridComponents<Leaf extends object, Group extends object>(
  controller: Parameters<typeof createDataGridComponents<Leaf, Group>>[0],
): PresentedSuite<ReturnType<typeof createDataGridComponents<Leaf, Group>>> {
  const parts = createDataGridComponents(controller)
  return styled(parts, () => ({
    ...parts,
    Provider: provideEditorParts(parts.Provider, parts, -1),
    Root: styleRoot(parts.Root),
    Body: styleBody(parts.Body, false),
    SortTrigger: styleSortTrigger(parts.SortTrigger, controller),
    RowSelectionControl: styleSelectionControl(parts.RowSelectionControl, 'input'),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, 'button'),
  }))
}

export function createUIDataTreeGridComponents<Leaf extends object, Group extends object>(
  controller: Parameters<typeof createDataTreeGridComponents<Leaf, Group>>[0],
): PresentedSuite<ReturnType<typeof createDataTreeGridComponents<Leaf, Group>>> {
  const parts = createDataTreeGridComponents(controller)
  return styled(parts, () => ({
    ...parts,
    Provider: provideEditorParts(parts.Provider, parts, -1),
    Root: styleRoot(parts.Root),
    Body: styleBody(parts.Body, false),
    SortTrigger: styleSortTrigger(parts.SortTrigger, controller),
    RowSelectionControl: styleSelectionControl(parts.RowSelectionControl, 'input'),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, 'button'),
  }))
}
