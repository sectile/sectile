<script setup lang="ts" generic="Cells extends WireCells<Cells> = TabularCellRecord, ID extends ColumnID<Cells> = ColumnID<Cells>">
import type { TabularCellRecord } from '@sectile/tabular'
import { useAttrs, type VNodeChild } from 'vue'
import { useRemoteDataView, type RemoteDataTableProps } from './remote-data'
import type { ColumnID, TableCell, WireCells } from './table-columns'

defineOptions({ inheritAttrs: false })
// `framed` keeps the table's border unless it is turned off, so it must stay unset rather than become false.
const props = withDefaults(defineProps<RemoteDataTableProps<Cells, ID>>(), { framed: undefined })
const slots = defineSlots<{ cell?: (scope: TableCell<NoInfer<Cells>, NoInfer<ID>>) => VNodeChild }>()

const { render: Render, reload } = useRemoteDataView<Cells, ID>({ props, attrs: useAttrs(), slots })
defineExpose({
  /** Reads the current page again, for example after the application changed a row. The rows stay until the answer. */
  reload,
})
</script>

<template>
  <Render />
</template>
