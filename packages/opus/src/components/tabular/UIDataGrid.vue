<script setup lang="ts" generic="Cells extends WireCells<Cells> = TabularCellRecord, ID extends ColumnID<Cells> = ColumnID<Cells>">
import type { TabularCellRecord } from '@sectile/tabular'
import { exportDataGrid, useDataGrid, type DataGridCommand, type DataGridController, type DataGridError } from '@sectile/vue/data-grid'
import { useAttrs, type Component, type VNodeChild } from 'vue'
import { useDataView, type DataViewProps } from './data-view'
import type { ColumnID, TableCell, WireCells } from './table-columns'
import { createUIDataGridComponents } from './tabular.components'

defineOptions({ inheritAttrs: false })
// `framed` keeps the grid's border unless it is turned off, so it must stay unset rather than become false.
const props = withDefaults(defineProps<DataViewProps<Cells, ID> & {
  /** `visual` (default) draws a merged cell and keeps every cell in the accessibility tree; `merged` states it with ARIA. */
  spanSemantics?: 'visual' | 'merged' | undefined
  /** The component that shows a button copying the cell range, or the current cell, to the clipboard, `TabularCopyButton`. */
  copyButton?: Component | undefined
  onCommand?: ((command: DataGridCommand) => void) | undefined
  /** Reports an event the grid refused. Without it the grid throws the error. */
  onError?: ((error: DataGridError) => void) | undefined
}>(), { framed: undefined })
const slots = defineSlots<{ cell?: (scope: TableCell<NoInfer<Cells>, NoInfer<ID>>) => VNodeChild }>()

const { render: Render, reload } = useDataView<Cells, ID, DataGridController>({
  mode: 'grid', partsOf: createUIDataGridComponents, exportRows: exportDataGrid, copyButton: () => props.copyButton,
  use: options => useDataGrid({ ...options, ...(props.spanSemantics === undefined ? {} : { spanSemantics: props.spanSemantics }) }),
}, { props, attrs: useAttrs(), slots })
defineExpose({
  /** Reads the rows of the page again, for example after the application changed one on the server. They stay until the answer. */
  reload,
})
</script>

<template>
  <Render />
</template>
