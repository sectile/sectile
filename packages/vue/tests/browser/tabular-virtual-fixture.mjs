import { createApp, h, nextTick, ref, shallowRef } from 'vue'
import { createDataTableVirtualAdapter } from '@sectile/tabular/virtual'
import { useDataGrid, createDataGridComponents } from '../../.verification-dist/tabular/data-grid.js'
import { useDataTable, createDataTableComponents } from '../../.verification-dist/tabular/data-table.js'
import { VirtualList } from '../../.verification-dist/virtual-list.js'
import { VirtualizerItem, VirtualizerRoot, VirtualizerSurface } from '../../.verification-dist/virtual-core.js'
import { useTabularVirtual } from '../../.verification-dist/virtual/virtual-tabular.js'

const exact = (value) => ({ kind: 'exact', value })
const estimated = (value) => ({ kind: 'estimated', value })
const flatViewport = Object.freeze({ x: 0, y: 0, width: 320, height: 96 })
const nativeViewport = Object.freeze({ x: 0, y: 0, width: 320, height: 104 })
const columns = [{ id: 'id' }, { id: 'name', capabilities: ['edit'], minSize: 50, maxSize: 150 }, { id: 'score' }]
const rows = Array.from({ length: 80 }, (_, index) => ({ kind: 'leaf', id: `r${index}`, cells: { id: index, name: `Row ${index}`, score: index * 2 } }))
// The grid scenario: many rows and columns, a pinned start and a pinned end column, and an editable cell.
function gridShape(total, centerColumns) {
  return Object.freeze({
    total,
    columns: [
      { id: 'id', size: 90, initialPin: 'start' },
      { id: 'name', size: 120, capabilities: ['edit'] },
      ...Array.from({ length: centerColumns }, (_, index) => ({ id: `c${index}`, size: 80 })),
      { id: 'total', size: 90, initialPin: 'end' },
    ],
  })
}

export async function runTabularVirtualScenarios() {
  return Object.freeze({
    'tabular-virtual-flat': await flatScenario(),
    'tabular-virtual-native': await nativeScenario(),
    'tabular-virtual-grid': await gridScenario(gridShape(5000, 40)),
    // The scale the contract names: 100,000 rows by several hundred columns, with the frame and heap cost of scrolling it.
    'tabular-virtual-scale': await gridScenario(gridShape(100_000, 300), true),
    'tabular-controlled-contracts': await controlledContractScenario(),
  })
}

async function flatScenario() {
  const host = fixtureHost('flat')
  const list = ref()
  let controller
  const app = createApp({ setup() { controller = readyGrid(); const DataGrid = createDataGridComponents(controller); return () => h(DataGrid.Provider, null, { default: () => h(DataGrid.Root, { 'aria-label': 'Flat virtual grid' }, { default: () => h(VirtualList, { ref: list, items: controller.getProjection().rows, getID: (entry) => entry.rowID, sizePolicy: { kind: 'fixed', extent: 24 }, overscan: 0, initialViewport: flatViewport, style: { width: '320px', height: '96px', overflow: 'auto' }, itemAttributes: (entry) => ({ role: 'row', 'data-flat-row': entry.rowID }) }, { item: ({ value }) => h('span', { role: 'gridcell' }, value.row.cells.name) }) }) }) } })
  try {
    app.mount(host); await settle(); list.value.flush(); await settle()
    const rendered = host.querySelectorAll('[data-flat-row]').length
    return Object.freeze({ ok: rendered > 0 && rendered < rows.length && host.querySelector('[role="grid"]') !== null, rendered, total: rows.length, rawVirtualList: true })
  } finally { app.unmount(); host.remove() }
}

async function nativeScenario() {
  const host = fixtureHost('native'); const root = ref(); let controller; let adapter; const errors = []
  const app = createApp({
    setup() {
      controller = readyTable()
      const DataTable = createDataTableComponents(controller)
      adapter = createDataTableVirtualAdapter({ projection: controller.getProjection(), rowExtents: { kind: 'uniform', extent: estimated(26) } })
      return () => h(DataTable.Provider, null, {
        default: () => h(VirtualizerRoot, { ref: root, defaultState: adapter.state, strategy: adapter.strategy, initialViewport: nativeViewport, overscan: 0, style: { width: '320px', height: '104px', overflow: 'auto' }, onError: (error) => errors.push(`${error.code}:${error.message}`) }, {
          default: ({ placements }) => h(VirtualizerSurface, { asChild: true }, {
            default: () => h(DataTable.Root, { 'aria-label': 'Native virtual table' }, {
              default: () => h(DataTable.Body, { manual: true }, {
                default: () => placements.map((placement) => h(VirtualizerItem, { key: placement.id, placement, asChild: true }, {
                  default: () => h(DataTable.Row, { rowID: placement.id }, {
                    default: () => h(DataTable.Cell, { rowID: placement.id, column: 'name' }, () => rows[placement.index]?.cells.name),
                  }),
                })),
              }),
            }),
          }),
        }),
      })
    },
  })
  try {
    app.mount(host); await settle(); root.value.flush(); await settle()
    root.value.measure([{ index: 0, extent: exact(41) }]); root.value.flush(); await settle()
    const rendered = host.querySelectorAll('[data-part="row"]').length
    const measured = root.value.state.extents.extentAt(0)?.value
    const wrappers = host.querySelectorAll('table > tbody > [data-scope="virtualizer"][data-part="item"]').length
    const placementCount = root.value.plan?.placements.length ?? 0
    return Object.freeze({ ok: rendered > 0 && rendered < rows.length && measured === 41 && wrappers === 0 && host.querySelector('table > tbody') !== null, rendered, placementCount, domainSize: root.value.state.domain.size, viewport: root.value.plan?.viewport ?? null, errors, total: rows.length, measured, nativeTable: host.querySelector('table > tbody') !== null, extraItemWrappers: wrappers })
  } finally { app.unmount(); host.remove() }
}

/**
 * The body of a grid renders the rows and center columns of its viewport: its pins stay in place at both
 * ends, a merged cell reaches across the window edge, the cursor reveals and keeps focus wherever it goes,
 * and an editor survives leaving the window.
 */
async function gridScenario(shape, measureScale = false) {
  const bigTotal = shape.total; const bigColumns = shape.columns
  const host = fixtureHost('grid'); const scrollport = shallowRef(null); let controller; let virtual
  // The layout a stylesheet gives a grid: rows are flex lines of fixed-height cells, and pinned cells stick to their edge.
  const style = document.createElement('style')
  style.textContent = `
    [data-scenario="grid"] [data-part="header-row"], [data-scenario="grid"] [data-part="row"] { display: flex; min-width: max-content }
    [data-scenario="grid"] [data-part="cell"], [data-scenario="grid"] [data-part="column-header"] { flex: none; box-sizing: border-box; height: 28px; overflow: hidden; white-space: nowrap; background: #fff }
    [data-scenario="grid"] [data-part="header"] { position: sticky; top: 0; z-index: 2; background: #fff }
    [data-scenario="grid"] [data-pinned] { position: sticky; z-index: 1 }
    [data-scenario="grid"] [data-pinned="start"] { inset-inline-start: var(--sectile-pin-offset, 0px) }
    [data-scenario="grid"] [data-pinned="end"] { inset-inline-end: var(--sectile-pin-offset, 0px) }`
  document.head.append(style)
  const app = createApp({
    setup() {
      controller = useDataGrid({
        limits: { maxRetainedWindowRows: 400 },
        defaultAccessState: { kind: 'window', window: { start: 0, size: 100, total: bigTotal, revision: 0, requestGeneration: 0, pending: null } },
        defaultDetailExpansion: ['r3'],
        source: async (request) => bigResponse(request, shape),
      })
      virtual = useTabularVirtual({ controller, scrollport, rowExtent: 28, detailExtent: 40, overscan: 4 })
      const DataGrid = createDataGridComponents(controller)
      return () => h('div', { ref: (element) => { scrollport.value = element }, 'data-grid-scroll': '', style: { width: '420px', height: '220px', overflow: 'auto', position: 'relative' } }, [
        h(DataGrid.Provider, null, {
          default: () => h(DataGrid.Root, { 'aria-label': 'Large virtual grid', onCommand: virtual.onCommand }, {
            default: () => [
              h(DataGrid.Header, null, { default: () => h(DataGrid.HeaderRow, null, { default: () => bigColumns.map((column) => h(DataGrid.ColumnHeader, { key: column.id, column: column.id }, () => column.id)) }) }),
              h(DataGrid.Body, { virtual }, {
                default: ({ row, columns: shown }) => shown.map((column) => h(DataGrid.Cell, { key: column, column }, {
                  default: () => column === 'name'
                    ? [h(DataGrid.Editor, { column, 'aria-label': `Edit ${row.id}` }), String(row.cells[column])]
                    : String(row.cells[column]),
                })),
                detail: ({ row }) => h('div', { 'data-detail-content': row.id, style: { height: '40px' } }, `Detail ${row.id}`),
              }),
            ],
          }),
        }),
      ])
    },
  })
  const counts = () => {
    const port = host.querySelector('[data-grid-scroll]')
    return { rows: port.querySelectorAll('[data-part="row"]').length, cells: port.querySelectorAll('[data-part="cell"]').length, nodes: port.querySelectorAll('*').length, scrollTop: port.scrollTop, scrollLeft: port.scrollLeft }
  }
  // Scrolls, then waits for the window access to load the rows in view.
  const scrollTo = async (top, left) => {
    const port = host.querySelector('[data-grid-scroll]'); port.scrollTop = top; port.scrollLeft = left
    for (let frame = 0; frame < 90; frame += 1) { await settle(); if (frame >= 3 && port.querySelectorAll('[data-part="row"]').length > 0) break }
    await settle()
  }
  try {
    app.mount(host); await settle(); await settle(); await settle()
    const port = host.querySelector('[data-grid-scroll]')
    const start = counts()
    const totalRows = Number(host.querySelector('[role="grid"]')?.getAttribute('aria-rowcount') ?? 0)
    // Far down and far right: the nodes stay bounded and the rows come from the loaded blocks.
    await scrollTo(1_000_000, 0)
    const far = counts()
    const farRows = [...port.querySelectorAll('[data-part="row"]')].map((row) => Number(row.getAttribute('data-row-id').slice(1)))
    await scrollTo(1_000_000, 100_000)
    const right = counts()
    const portBox = port.getBoundingClientRect()
    const pinnedStart = port.querySelector('[data-part="cell"][data-column-id="id"]'); const pinnedEnd = port.querySelector('[data-part="cell"][data-column-id="total"]')
    const startBox = pinnedStart?.getBoundingClientRect(); const endBox = pinnedEnd?.getBoundingClientRect()
    const clientRight = portBox.left + port.clientLeft + port.clientWidth
    const pinsStayPut = startBox !== undefined && endBox !== undefined && right.scrollLeft > 1000 && Math.abs(startBox.left - portBox.left - port.clientLeft) <= 1 && Math.abs(clientRight - endBox.right) <= 1
    // The cursor goes to the last loaded row with the keyboard, and the reveal scrolls it into the window with focus.
    // Loading the last block first makes that row the last one of the data.
    await scrollTo(bigTotal * 40, 0)
    await scrollTo(0, 0)
    const first = port.querySelector('[data-part="cell"][data-column-id="c0"]'); first?.focus({ preventScroll: true }); await settle()
    first?.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', ctrlKey: true, bubbles: true }))
    const revealFrames = []
    for (let frame = 0; frame < 400 && document.activeElement?.getAttribute('data-row-id') !== `r${bigTotal - 1}`; frame += 1) { await settle(); revealFrames.push(frame) }
    const active = document.activeElement
    const revealed = active?.getAttribute('data-row-id') === `r${bigTotal - 1}` && port.contains(active) && active?.getAttribute('aria-rowindex') !== null
    // An editor keeps its draft while its row is outside the window.
    await scrollTo(0, 0)
    const target = port.querySelector('[data-part="cell"][data-row-id="r1"][data-column-id="name"]')
    target?.focus({ preventScroll: true }); await settle()
    target?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await settle()
    const editor = port.querySelector('[data-part="editor"][data-row-id="r1"]')
    if (editor !== null) { editor.value = 'draft'; editor.dispatchEvent(new Event('input', { bubbles: true })) }
    await scrollTo(1_000_000, 0)
    const editorAway = port.querySelector('[data-part="editor"][data-row-id="r1"]')
    const editingSurvives = editor !== null && editorAway === editor && editorAway.value === 'draft'
    const bounded = start.nodes < 800 && far.nodes < 800 && right.nodes < 800 && far.rows < 60
    // Scrolling a diagonal path one frame at a time: what a frame costs, how many nodes it keeps and what the heap holds.
    let scale = null
    if (measureScale) {
      const heap = () => globalThis.performance.memory?.usedJSHeapSize ?? null
      let maxNodes = 0; let maxRows = 0
      // One frame per scroll step. `wheel` moves a few rows and columns a frame, as a wheel or a drag does;
      // `jump` moves across the whole data every frame, so each frame loads a block and renders other cells.
      const walk = async (from, stepTop, stepLeft, steps) => {
        port.scrollTop = from.top; port.scrollLeft = from.left
        for (let settled = 0; settled < 30; settled += 1) await settle()
        const frames = []
        let last = performance.now()
        for (let step = 1; step <= steps; step += 1) {
          port.scrollTop = from.top + step * stepTop; port.scrollLeft = from.left + step * stepLeft
          await new Promise((resolve) => requestAnimationFrame(() => resolve()))
          const now = performance.now(); frames.push(now - last); last = now
          const seen = counts(); maxNodes = Math.max(maxNodes, seen.nodes); maxRows = Math.max(maxRows, seen.rows)
        }
        const sorted = frames.toSorted((left, right) => left - right)
        const percentile = (ratio) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))] * 10) / 10
        return { steps, p50: percentile(0.5), p95: percentile(0.95), max: Math.round(sorted.at(-1) * 10) / 10 }
      }
      const heapBefore = heap()
      // The interval of frames that do nothing is the floor the others are read against.
      const idle = await walk({ top: 0, left: 0 }, 0, 0, 120)
      const wheel = await walk({ top: Math.floor(bigTotal / 2) * 28, left: 0 }, 56, 40, 240)
      const jump = await walk({ top: 0, left: 0 }, Math.floor((bigTotal * 28 - port.clientHeight) / 240), Math.floor((bigColumns.length * 80 - port.clientWidth) / 240), 240)
      scale = { rows: bigTotal, columns: bigColumns.length, maxNodes, maxRenderedRows: maxRows, frameMs: { idle, wheel, jump }, heapBytes: { before: heapBefore, after: heap() } }
    }
    return Object.freeze({
      ok: bounded && pinsStayPut && revealed && editingSurvives && totalRows >= bigTotal && (scale === null || scale.maxNodes < 900),
      bounded, pinsStayPut, revealed, editingSurvives, totalRows, revealFrames: revealFrames.length,
      startNodes: start.nodes, farNodes: far.nodes, rightNodes: right.nodes, farRows: farRows.length, farFirstRow: Math.min(...farRows),
      ...(scale === null ? {} : { scale }),
    })
  } finally { app.unmount(); host.remove(); style.remove() }
}

async function controlledContractScenario() {
  const host = fixtureHost('controlled-contracts')
  const cursor = ref({ current: null })
  const editState = ref({ kind: 'navigation' })
  const columnSizes = ref({ name: 100 })
  let controller
  const app = createApp({
    setup() {
      controller = useDataGrid({
        source: async (request) => response(request),
        cursor,
        editState,
        columnSizeState: columnSizes,
        onCursorChange: (value) => { cursor.value = value },
        onEditStateChange: (value) => { editState.value = value },
        onColumnSizeStateChange: (value) => { columnSizes.value = value.values },
      })
      const request = controller.requestState.value.pendingRequest
      if (request === null) throw new Error('missing request')
      const synchronized = controller.synchronizeView(response(request))
      if (!synchronized.ok) throw new Error(synchronized.error.message)
      const DataGrid = createDataGridComponents(controller)
      return () => h(DataGrid.Provider, null, {
        default: () => h(DataGrid.Root, { 'aria-label': 'Controlled contract grid' }, {
          default: () => [
            h(DataGrid.ColumnResizeHandle, { column: 'name' }),
            h(DataGrid.RowSelectionControl, { as: 'div', rowID: 'r0' }),
            // Enter begins an edit only in a cell that holds an editor.
            h(DataGrid.Cell, { rowID: 'r0', column: 'name' }, () => ['Row 0', h(DataGrid.Editor, { rowID: 'r0', column: 'name', 'aria-label': 'Edit r0' })]),
          ],
        }),
      })
    },
  })
  let resizeHandle
  try {
    app.mount(host); await settle()
    resizeHandle = host.querySelector('[data-part="column-resize-handle"]')
    const selection = host.querySelector('[data-part="row-selection-control"]')
    const cell = host.querySelector('[data-part="cell"]')
    resizeHandle?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    await settle()
    selection?.focus()
    selection?.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }))
    cell?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await settle()
    cell?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await settle()
    const beforeUnmount = resizeHandle?.getAttribute('aria-valuenow') ?? null
    const ok = beforeUnmount === '108'
      && resizeHandle?.getAttribute('aria-valuemin') === '50'
      && resizeHandle?.getAttribute('aria-valuemax') === '150'
      && selection?.getAttribute('aria-checked') === 'true'
      && selection?.tabIndex === 0
      && cursor.value.current?.rowID === 'r0'
      && editState.value.kind === 'editing'
    app.unmount()
    columnSizes.value = { name: 132 }
    await nextTick()
    return Object.freeze({ ok: ok && resizeHandle?.getAttribute('aria-valuenow') === beforeUnmount, columnSize: beforeUnmount, selection: selection?.getAttribute('aria-checked') ?? null, cursor: cursor.value.current, edit: editState.value.kind, cleanupStable: resizeHandle?.getAttribute('aria-valuenow') === beforeUnmount })
  } finally { if (host.isConnected) { app.unmount(); host.remove() } }
}

function readyTable() { const controller = useDataTable({ source: async (request) => response(request) }); const request = controller.requestState.value.pendingRequest; if (request === null) throw new Error('missing request'); const result = controller.synchronizeView(response(request)); if (!result.ok) throw new Error(result.error.message); return controller }
function readyGrid() { const controller = useDataGrid({ source: async (request) => response(request) }); const request = controller.requestState.value.pendingRequest; if (request === null) throw new Error('missing request'); const result = controller.synchronizeView(response(request)); if (!result.ok) throw new Error(result.error.message); return controller }
function response(request) { const start = request.access.kind === 'page' ? (request.access.page - 1) * request.access.itemsPerPage : request.access.start; const count = request.access.kind === 'page' ? request.access.itemsPerPage : request.access.count; return { protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision, expansionRevision: request.expansionRevision, viewRevision: 1, access: request.access, matchingLeafCount: { kind: 'known', value: rows.length }, visibleRowCount: { kind: 'known', value: rows.length }, rows: rows.slice(start, start + count), columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] } }
function bigResponse(request, { total: bigTotal, columns: bigColumns }) {
  const start = request.access.start; const count = Math.min(request.access.count, bigTotal - start)
  const bigRows = Array.from({ length: Math.max(0, count) }, (_, offset) => ({ kind: 'leaf', id: `r${start + offset}`, cells: Object.fromEntries(bigColumns.map((column) => [column.id, `${column.id}:${start + offset}`])) }))
  return { protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision, expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access, matchingLeafCount: { kind: 'known', value: bigTotal }, visibleRowCount: { kind: 'known', value: bigTotal }, rows: bigRows, columnSchema: { revision: request.columnSchemaRevision, columns: bigColumns, headers: [] }, removedRowIDs: [] }
}
function fixtureHost(id) { const host = document.createElement('section'); host.dataset.scenario = id; document.body.append(host); return host }
async function settle() { await nextTick(); await new Promise((resolve) => requestAnimationFrame(() => resolve())); await nextTick() }
