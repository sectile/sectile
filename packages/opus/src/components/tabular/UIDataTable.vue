<script setup lang="ts" generic="Cells extends WireCells<Cells> = TabularCellRecord, ID extends ColumnID<Cells> = ColumnID<Cells>">
import type { TabularCellRecord } from '@sectile/tabular'
import { useAttrs, type VNodeChild } from 'vue'
import { useLocalDataView, type LocalDataTableProps } from './local-data'
import type { ColumnID, TableCell, WireCells } from './table-columns'

defineOptions({ inheritAttrs: false })
// `framed` keeps the table's border unless it is turned off, so it must stay unset rather than become false.
const props = withDefaults(defineProps<LocalDataTableProps<Cells, ID>>(), { framed: undefined })
const slots = defineSlots<{ cell?: (scope: TableCell<NoInfer<Cells>, NoInfer<ID>>) => VNodeChild }>()

// Read at render so the table root sees whether an error listener is attached.
const Render = useLocalDataView<Cells, ID, 'table'>('table', props, useAttrs(), slots, {
  get onCommand() { return props.onCommand },
  get onError() { return props.onError },
  get 'onUpdate:selected'() { return props['onUpdate:selected'] },
})
</script>

<template>
  <Render />
</template>
