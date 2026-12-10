<script setup lang="ts" generic="Cells extends WireCells<Cells> = TabularCellRecord, ID extends ColumnID<Cells> = ColumnID<Cells>">
import type { TabularCellRecord } from '@sectile/tabular'
import { useAttrs, type VNodeChild } from 'vue'
import { useLocalDataView, type ColumnID, type LocalDataTableProps, type TableCell, type WireCells } from './local-data'

defineOptions({ inheritAttrs: false })
const props = defineProps<LocalDataTableProps<Cells, ID>>()
const slots = defineSlots<{ cell?: (scope: TableCell<NoInfer<Cells>, NoInfer<ID>>) => VNodeChild }>()

// Read at render so the table root sees whether an error listener is attached.
const Render = useLocalDataView<Cells, ID, 'table'>('table', props, useAttrs(), slots, {
  get onCommand() { return props.onCommand },
  get onError() { return props.onError },
})
</script>

<template>
  <Render />
</template>
