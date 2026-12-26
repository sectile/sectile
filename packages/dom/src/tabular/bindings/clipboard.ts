import {
  getTabularRangeValues,
  mapPasteRange,
  parseTabularHTMLTable,
  parseTabularTSV,
  serializeTabularHTMLTable,
  serializeTabularTSV,
  type TabularPasteChange,
  type TabularRangeProjection,
  type TabularRangeValues,
} from '@sectile/tabular/interchange'
import type { TabularCellAddress, TabularResult } from '@sectile/tabular'
import { focusedElementOf } from '../../internal/focus-loss.js'
import type { TabularDOMClipboardOptions } from '../tabular.contracts.js'
import type { BindingScope } from './scope.js'

/** What the clipboard binding needs of its grid. */
export interface GridClipboardHost {
  readonly root: HTMLElement
  readonly scope: BindingScope
  projection(): TabularRangeProjection
  editing(): boolean
  /** Whether focus is on a cell, an editor or the root, and not on a widget inside a cell. */
  ownsFocus(target: EventTarget | null): boolean
  /** Sends one `commit-values` event and says how it went. */
  commit(changes: readonly TabularPasteChange[]): TabularResult<unknown>
}

const DEFAULT_MAX_PASTE_CELLS = 1_000_000

interface CopyPayload {
  readonly text: string
  readonly html: string
  readonly range: TabularRangeValues
}

/**
 * Copy and paste of a grid's cell range. One instance per connection; every listener it adds is released with
 * the connection's scope, and it keeps no timer.
 *
 * Copy runs in the `keydown` of Ctrl/Cmd+C: it serializes synchronously and writes one `ClipboardItem` with
 * `navigator.clipboard.write` in the same task, which is what lets the browser accept the write without a
 * prompt. Where that API is missing the key is left alone and the browser's own `copy` event, which the document
 * listener answers, does the work; a write the browser refuses falls back to the same event through
 * `execCommand('copy')`. Paste reads `clipboardData` of the document `paste` event, and never calls
 * `navigator.clipboard.read`, so it asks for no permission.
 */
export class GridClipboard {
  readonly #host: GridClipboardHost
  readonly #options: TabularDOMClipboardOptions
  readonly #copies: boolean

  public constructor(host: GridClipboardHost, options: TabularDOMClipboardOptions) {
    this.#host = host
    this.#options = options
    this.#copies = options.copy !== false
    const document = host.root.ownerDocument
    if (this.#copies) this.#listen(document, 'copy', (event) => this.#copyEvent(event))
    if (options.paste !== false) this.#listen(document, 'paste', (event) => this.#pasteEvent(event))
  }

  #listen(document: Document, type: 'copy' | 'paste', listener: (event: ClipboardEvent) => void): void {
    const typed = listener as EventListener
    document.addEventListener(type, typed)
    this.#host.scope.retain(() => document.removeEventListener(type, typed))
  }

  /**
   * Handles Ctrl/Cmd+C. True when the key was consumed by an asynchronous clipboard write; false leaves the key
   * to the browser, whose `copy` event follows.
   */
  public copyKey(event: KeyboardEvent): boolean {
    if (!this.#copies || this.#host.editing() || this.#selectingText()) return false
    const view = this.#host.root.ownerDocument.defaultView
    const clipboard = view?.navigator.clipboard as { write?: (items: unknown[]) => Promise<void> } | undefined
    const Item = (view as (Window & { ClipboardItem?: new (items: Record<string, Blob>) => unknown }) | null)?.ClipboardItem
    if (view === null || typeof clipboard?.write !== 'function' || Item === undefined) return false
    const payload = this.#serialize()
    if (payload === null) return false
    let pending: Promise<void>
    try {
      const item = new Item({
        'text/plain': new view.Blob([payload.text], { type: 'text/plain' }),
        'text/html': new view.Blob([payload.html], { type: 'text/html' }),
      })
      pending = clipboard.write([item])
    } catch {
      return false
    }
    event.preventDefault()
    pending.then(
      () => this.#copied(payload),
      (error: unknown) => {
        // The browser refused, for example without user activation or in an unfocused document: the `copy` event can still do it.
        let handled = false
        try { handled = this.#host.root.ownerDocument.execCommand('copy') } catch { handled = false }
        if (!handled) this.#options.onError?.({ phase: 'copy', error })
      },
    )
    return true
  }

  #serialize(): CopyPayload | null {
    const read = getTabularRangeValues(this.#host.projection())
    if (!read.ok) return null
    return { text: serializeTabularTSV(read.value.values), html: serializeTabularHTMLTable(read.value.values), range: read.value }
  }

  #copied(payload: CopyPayload): void {
    this.#options.onCopy?.({ rows: payload.range.rowIDs.length, columns: payload.range.columnIDs.length, complete: payload.range.complete })
  }

  /** Whether a clipboard event is about the grid: focus is on one of its cells, and the person is not selecting text in it. */
  #applies(): boolean {
    const focused = focusedElementOf(this.#host.root)
    if (focused === null || !this.#host.root.contains(focused) || !this.#host.ownsFocus(focused) || this.#host.editing()) return false
    return !this.#selectingText()
  }

  /** Whether the person has selected text inside the grid, which a copy gesture must leave to the browser. */
  #selectingText(): boolean {
    const selection = this.#host.root.ownerDocument.getSelection()
    return selection !== null && !selection.isCollapsed && this.#host.root.contains(selection.anchorNode)
  }

  #copyEvent(event: ClipboardEvent): void {
    if (event.defaultPrevented || event.clipboardData === null || !this.#applies()) return
    const payload = this.#serialize()
    if (payload === null) return
    event.clipboardData.setData('text/plain', payload.text)
    event.clipboardData.setData('text/html', payload.html)
    event.preventDefault()
    this.#copied(payload)
  }

  #pasteEvent(event: ClipboardEvent): void {
    if (event.defaultPrevented || event.clipboardData === null || !this.#applies()) return
    const projection = this.#host.projection()
    const anchor = pasteAnchor(projection)
    if (anchor === null) return
    const maxCells = this.#options.maxPasteCells ?? DEFAULT_MAX_PASTE_CELLS
    const plain = event.clipboardData.getData('text/plain')
    // Plain text is the tab-separated form every spreadsheet writes; the HTML table is the fallback for sources that write only that.
    const matrix = plain !== '' ? parseTabularTSV(plain, { maxCells }) : parseTabularHTMLTable(event.clipboardData.getData('text/html'), { maxCells })
    if (matrix.ok && matrix.value.length === 0) return
    event.preventDefault()
    if (!matrix.ok) { this.#options.onError?.({ phase: 'paste', error: matrix.error }); return }
    const mapped = mapPasteRange(anchor, matrix.value, { projection })
    if (!mapped.ok) { this.#options.onError?.({ phase: 'paste', error: mapped.error }); return }
    const { changes, skipped, clipped } = mapped.value
    if (changes.length > 0) {
      const committed = this.#host.commit(changes)
      if (!committed.ok) { this.#options.onError?.({ phase: 'paste', error: committed.error }); return }
    }
    this.#options.onPaste?.({ changed: changes.length, skipped, clipped })
  }
}

/** Where a paste starts: the top-left cell of the range, or the cursor's cell. */
function pasteAnchor(projection: TabularRangeProjection): TabularCellAddress | null {
  const range = projection.cellRange
  if (range !== null) {
    const row = projection.rows[range.firstRowIndex]?.row
    const { start, center, end } = projection.columns
    const columnID = [...start, ...center, ...end][range.firstColumnIndex]
    if (row !== undefined && (row.kind === 'leaf' || row.kind === 'group') && columnID !== undefined) return { rowID: row.id, columnID }
  }
  const current = projection.cursor.current
  return current === null || 'kind' in current ? null : current
}
