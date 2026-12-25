<script setup lang="ts" generic="Cells extends WireCells<Cells> = TabularCellRecord, ID extends ColumnID<Cells> = ColumnID<Cells>">
import type { TabularCellRecord } from '@sectile/tabular'
import { exportDataTable, useDataTable, type DataTableCommand, type DataTableController, type DataTableError } from '@sectile/vue/data-table'
import { useAttrs, type VNodeChild } from 'vue'
import { useDataView, type DataViewProps } from './data-view'
import type { ColumnID, TableCell, WireCells } from './table-columns'
import { createUIDataTableComponents } from './tabular.components'

defineOptions({ inheritAttrs: false })
// `framed` keeps the table's border unless it is turned off, so it must stay unset rather than become false.
const props = withDefaults(defineProps<DataViewProps<Cells, ID> & {
  onCommand?: ((command: DataTableCommand) => void) | undefined
  /** Reports an event the table refused. Without it the table throws the error. */
  onError?: ((error: DataTableError) => void) | undefined
}>(), { framed: undefined })
const slots = defineSlots<{ cell?: (scope: TableCell<NoInfer<Cells>, NoInfer<ID>>) => VNodeChild }>()

const { render: Render, reload } = useDataView<Cells, ID, DataTableController>({
  mode: 'table', use: options => useDataTable(options), partsOf: createUIDataTableComponents, exportRows: exportDataTable,
}, { props, attrs: useAttrs(), slots })
defineExpose({
  /** Reads the rows of the page again, for example after the application changed one on the server. They stay until the answer. */
  reload,
})
</script>

<template>
  <Render />
</template>
