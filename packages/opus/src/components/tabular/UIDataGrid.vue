<script setup lang="ts" generic="Cells extends WireCells<Cells> = TabularCellRecord, ID extends ColumnID<Cells> = ColumnID<Cells>">
import type { TabularCellRecord } from '@sectile/tabular'
import { useAttrs, type VNodeChild } from 'vue'
import { useLocalDataView, type ColumnID, type LocalDataGridProps, type TableCell, type WireCells } from './local-data'

defineOptions({ inheritAttrs: false })
const props = defineProps<LocalDataGridProps<Cells, ID>>()
const slots = defineSlots<{ cell?: (scope: TableCell<NoInfer<Cells>, NoInfer<ID>>) => VNodeChild }>()

// Read at render so the grid root sees whether an error listener is attached.
const Render = useLocalDataView<Cells, ID, 'grid'>('grid', props, useAttrs(), slots, {
  get onCommand() { return props.onCommand },
  get onError() { return props.onError },
})
</script>

<template>
  <Render />
</template>
