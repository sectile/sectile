import { createDataGridComponents } from '@sectile/vue/data-grid'
import { createDataTableComponents } from '@sectile/vue/data-table'
import { createDataTreeGridComponents } from '@sectile/vue/data-tree-grid'
import { defineComponent, h, mergeProps, provide, type Component, type VNode } from 'vue'
import UIButton from '../button/UIButton.vue'
import { hasCustomControlContent, usesAsChild } from '../shared/control.attributes'
import { useMessages } from '../shared/opus.messages'
import UICheckboxBox from '../selection/UICheckboxBox.vue'
import UITabularColumnAction from './UITabularColumnAction.vue'
import { tabularEditorPartsKey, type TabularEditorParts } from './tabular.editing'
import { tabularMessages, type TabularMessages } from './tabular.messages'

/**
 * The Provider also hands the grid's editing parts to the Opus editors rendered under it, so an editor needs
 * no suite of its own: `UITabularTextEditor` and the others read them from here.
 */
function provideEditorParts<Part extends Component>(Provider: Part, editing: TabularEditorParts): Part {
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

function styleSortTrigger<Part extends Component>(Trigger: Part): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const messages = useMessages('tabular', tabularMessages)
      return () => {
        if (hasCustomControlContent(attrs, slots) || (attrs['as'] != null && attrs['as'] !== 'button')) {
          return h(Trigger, attrs, slots)
        }
        const label = String(attrs['aria-label'] ?? attrs['title'] ?? messages.value.sort(String(attrs['column'])))
        return h(Trigger, { ...attrs, asChild: true }, () => h(UITabularColumnAction, { kind: 'sort', label }))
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

/** The root keeps a polite live region unless the author supplies their own `announce`. */
function styleRoot<Part extends Component>(Root: Part): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const messages = useMessages('tabular', tabularMessages)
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
      return () => h(Root, { announce, announceColumnMove, announceSelection, announceCommitFailure, announceEditReverted, ...attrs }, slots)
    },
  }) as unknown as Part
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
      const fitColumns = (element: unknown) => {
        if (!(element instanceof Element)) return
        const count = headerColumnCount(element)
        const cell = element.firstElementChild
        if (count !== null && cell instanceof HTMLTableCellElement && cell.colSpan !== count) cell.colSpan = count
      }
      const row = (kind: string, content: string | (VNode | null)[]) => {
        const inner = h('div', { class: 'opus-tabular-status__content' }, content)
        return table
          ? h('tr', { class: 'opus-tabular-status', 'data-opus-tabular-status': kind, ref: fitColumns }, h('td', { class: 'opus-tabular-status__cell', colspan: 1000 }, [inner]))
          : h('div', { class: 'opus-tabular-status', 'data-opus-tabular-status': kind, role: 'row' }, h('div', { class: 'opus-tabular-status__cell', role: 'gridcell' }, [inner]))
      }
      const emptyText = (status: string) => status === 'empty-no-matches' ? messages.value.noMatches
        : status === 'not-loaded' ? messages.value.notLoaded : messages.value.noData
      return () => h(Body, attrs, {
        loading: () => row('loading', messages.value.loading),
        empty: ({ status }: StatusScope) => row(status, emptyText(status)),
        error: ({ retryable, retry }: StatusScope) => row('error', [
          h('span', messages.value.loadFailed),
          retryable !== false && retry ? h(UIButton, { size: 'sm', variant: 'soft', onClick: retry }, () => messages.value.retry) : null,
        ]),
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
): ReturnType<typeof createDataTableComponents<Leaf, Group>> {
  const parts = createDataTableComponents(controller)
  return styled(parts, () => ({
    ...parts,
    Root: styleRoot(parts.Root),
    Body: styleBody(parts.Body, true),
    SortTrigger: styleSortTrigger(parts.SortTrigger),
    SelectionControl: styleSelectionControl(parts.SelectionControl, 'input'),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, 'button'),
  }))
}

export function createUIDataGridComponents<Leaf extends object, Group extends object>(
  controller: Parameters<typeof createDataGridComponents<Leaf, Group>>[0],
): ReturnType<typeof createDataGridComponents<Leaf, Group>> {
  const parts = createDataGridComponents(controller)
  return styled(parts, () => ({
    ...parts,
    Provider: provideEditorParts(parts.Provider, parts),
    Root: styleRoot(parts.Root),
    Body: styleBody(parts.Body, false),
    SortTrigger: styleSortTrigger(parts.SortTrigger),
    RowSelectionControl: styleSelectionControl(parts.RowSelectionControl, 'input'),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, 'button'),
  }))
}

export function createUIDataTreeGridComponents<Leaf extends object, Group extends object>(
  controller: Parameters<typeof createDataTreeGridComponents<Leaf, Group>>[0],
): ReturnType<typeof createDataTreeGridComponents<Leaf, Group>> {
  const parts = createDataTreeGridComponents(controller)
  return styled(parts, () => ({
    ...parts,
    Provider: provideEditorParts(parts.Provider, parts),
    Root: styleRoot(parts.Root),
    Body: styleBody(parts.Body, false),
    SortTrigger: styleSortTrigger(parts.SortTrigger),
    RowSelectionControl: styleSelectionControl(parts.RowSelectionControl, 'input'),
    BulkSelectionControl: styleSelectionControl(parts.BulkSelectionControl, 'button'),
  }))
}
