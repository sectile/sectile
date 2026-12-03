<script setup lang="ts" generic="Cells extends WireCells<Cells> = TabularCellRecord, ID extends ColumnID<Cells> = ColumnID<Cells>">
import type { TabularCellRecord } from "@sectile/tabular";
import { useAttrs, type VNodeChild } from "vue";
import { createComponentEvents, type ComponentEventSource } from "../../component-events";
import { useLocalDataView, type ColumnID, type LocalDataTableEvents, type LocalDataTableProps, type TableCell, type WireCells } from "./local-data";

defineOptions({ inheritAttrs: false });
const props = defineProps<LocalDataTableProps<Cells, ID>>();
const slots = defineSlots<{ cell?: (scope: TableCell<NoInfer<Cells>, NoInfer<ID>>) => VNodeChild }>();

const events = createComponentEvents<LocalDataTableEvents>();
defineExpose<ComponentEventSource<LocalDataTableEvents>>(events.source);

const Render = useLocalDataView<Cells, ID, "table">("table", props, useAttrs(), slots, {
  "onDispatch:command": context => events.emit("dispatch:command", context),
  "onReport:error"(context) {
    if (!events.hasListeners("report:error")) throw context.error;
    events.emit("report:error", context);
  },
});
</script>

<template>
  <Render />
</template>
