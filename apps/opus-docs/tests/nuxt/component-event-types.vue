<script setup lang="ts">
import {
  createDataGridComponents, createDataTableComponents, createTableData, defineComponentHandlers, defineFormHandlers, useComponentEvent,
} from "@connextable/ui";
import { object, pipe, string, transform } from "valibot";

function expectType<T>(_value: T) {}

const tableData = createTableData({ rows: [{ id: "a", cells: { count: 1 } }], columns: [{ id: "count", label: "Count" }] });

const drag = useComponentTransition("FileInput", "dragState");
expectType<"idle" | "dragging" | undefined>(drag.latest.value?.current);
const selection = useComponentEvent("FileInput", "select");
expectType<readonly File[] | undefined>(selection.latest.value?.value);
const selectedFileCount = useComponentEvent("FileInput", "select", {
  select: ({ value, detail }) => {
    expectType<string>(detail.source);
    return value.length;
  },
});
expectType<number | undefined>(selectedFileCount.latest.value);

const button = useComponentEvent("Button", "click");
expectType<MouseEvent | undefined>(button.latest.value);

type TableRoot = InstanceType<ReturnType<typeof createDataTableComponents>["Root"]>["$props"];
type GridRoot = InstanceType<ReturnType<typeof createDataGridComponents>["Root"]>["$props"];
type TableCommand = Parameters<NonNullable<TableRoot["onCommand"]>>[0];
type GridCommand = Parameters<NonNullable<GridRoot["onCommand"]>>[0];
const table = useComponentEvent("DataTable", "command");
expectType<TableCommand | undefined>(table.latest.value);
const tableError = useComponentEvent("DataTable", "error");
expectType<Parameters<NonNullable<TableRoot["onError"]>>[0] | undefined>(tableError.latest.value);
const grid = useComponentEvent("DataGrid", "command");
expectType<GridCommand | undefined>(grid.latest.value);
const gridError = useComponentEvent("DataGrid", "error");
expectType<Parameters<NonNullable<GridRoot["onError"]>>[0] | undefined>(gridError.latest.value);

const inputHandlers = defineComponentHandlers("FileInput", {
  "update:modelValue": files => expectType<readonly File[]>(files),
  "select": ({ value, detail }) => { expectType<readonly File[]>(value); expectType<string>(detail.source); },
  "reject": ({ error }) => expectType<string>(error.code),
});
const { schema, bindings: formHandlers } = defineFormHandlers({
  schema: object({ quantity: pipe(string(), transform(Number)) }),
  submit({ value }) {
    expectType<number>(value.quantity);
    // @ts-expect-error The handler receives the validated output, after transformation.
    expectType<string>(value.quantity);
  },
  events: { submit: event => expectType<SubmitEvent>(event) },
});
const { schema: optionalSchema, bindings: optionalHandlers } = defineFormHandlers({
  ...(Math.random() > 0.5 ? { schema } : {}),
  submit({ value }) {
    expectType<unknown>(value.quantity);
  },
});
// @ts-expect-error State transitions use the transition prop.
useComponentEvent("FileInput", "dragState");
// @ts-expect-error Bindings use event names.
useComponentEvent("FileInput", "onUpdate:modelValue");
// @ts-expect-error The last event is read-only.
selection.latest.value = undefined;
// @ts-expect-error Unknown component names have no public event contract.
useComponentEvent("MissingComponent", "click");
</script>

<template>
  <UIForm v-bind="formHandlers" :schema />
  <UIForm v-bind="optionalHandlers" :schema="optionalSchema" />
  <UIFileInput v-bind="inputHandlers" :transition="drag.transition" />
  <UIDataTable label="Table" :data="tableData" v-bind="{ ...table.bindings, ...tableError.bindings }" @command="expectType<TableCommand>($event)" />
  <UIDataGrid label="Grid" :data="tableData" v-bind="{ ...grid.bindings, ...gridError.bindings }" />
  <UIButton v-bind="button.bindings" label="Button" />
</template>
