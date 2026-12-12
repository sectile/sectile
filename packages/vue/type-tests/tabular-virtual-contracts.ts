import type { ShallowRef } from 'vue'
import type { DataGridController } from '@sectile/vue/data-grid'
import { useDataTable } from '@sectile/vue/data-table'
import { useTabularVirtual, type TabularVirtual, type UseTabularVirtualOptions } from '@sectile/vue/virtual/tabular'

declare const scrollport: ShallowRef<HTMLElement | null>
declare const grid: DataGridController<{ name: string }, { name: string }>

// A grid and a table pass their controller; only the extent of a row is required.
const gridVirtual: TabularVirtual = useTabularVirtual({ controller: grid, scrollport, rowExtent: 40 })
const tableVirtual: TabularVirtual = useTabularVirtual({ controller: useDataTable({ source: async () => { throw new Error('unused') } }), scrollport, rowExtent: 40 })

const options: UseTabularVirtualOptions = { controller: grid, scrollport, rowExtent: 40, detailExtent: 96, columnExtent: 120, overscan: 6, columnOverscan: 2, columns: true, blockSize: 100 }
void options

// The binding reads a window, a rendered column list, and reveals rows and cells.
const columns: readonly string[] | null = gridVirtual.columns
const keys: readonly string[] = gridVirtual.rowsRendered.value
const scrolled: boolean = tableVirtual.scrollToRow('r1', 'center')
gridVirtual.onCommand({ type: 'request-reveal-cell', cell: { rowID: 'r1', columnID: 'name' } })
void [columns, keys, scrolled]

// @ts-expect-error The extent of a row is required: rows are laid out before they are measured.
useTabularVirtual({ controller: grid, scrollport })
