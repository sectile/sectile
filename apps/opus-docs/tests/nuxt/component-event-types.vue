<script setup lang="ts">
import {
  createDataGridComponents, createDataTableComponents, createTableData, defineComponentHandlers, useComponentEvent,
  type AsyncActionStatusTransitionContext, type CopyToClipboardStatusTransitionContext, type FileInputDragTransitionContext,
  type FileUploadFileTransitionContext, type FileUploadQueueItemStatusTransitionContext, type FileUploadStatusTransitionContext,
  type FullscreenActiveTransitionContext, type ImageLoadStatusTransitionContext, type InfiniteScrollLoadStatusTransitionContext,
  type ScrollSpyActiveIdTransitionContext, type StateTransitionContext, type TimerRunningTransitionContext,
} from "@connextable/ui";

function expectType<T>(_value: T) {}

type Receipt = { uploaded: number };
const file = new File(["contents"], "sample.txt");
const items = [{ id: "sample", file }] as const;
const adapter = () => ({ result: Promise.resolve({ uploaded: 1 }) });
const tableData = createTableData({ rows: [{ id: "a", cells: { count: 1 } }], columns: [{ id: "count", label: "Count" }] });
const work = async (input: number) => String(input);
const source = { read() {} };

const { latest, bindings: dragBindings } = useComponentEvent("FileInput", "change:dragState", {
  onEvent(context) {
    expectType<FileInputDragTransitionContext>(context);
    expectType<StateTransitionContext<"idle" | "dragging">>(context);
  },
});
expectType<FileInputDragTransitionContext | undefined>(latest.value);
const selection = useComponentEvent("FileInput", "accept:selection");
expectType<readonly File[] | undefined>(selection.latest.value?.value);
const selectedFileCount = useComponentEvent("FileInput", "accept:selection", {
  select: ({ value, detail }) => {
    expectType<string>(detail.source);
    return value.length;
  },
});
expectType<number | undefined>(selectedFileCount.latest.value);

const upload = useComponentEvent("FileUpload", "change:status", { props: { file, adapter } });
expectType<FileUploadStatusTransitionContext<Receipt> | undefined>(upload.latest.value);
const fileChange = useComponentEvent("FileUpload", "change:file");
expectType<FileUploadFileTransitionContext | undefined>(fileChange.latest.value);
const queue = useComponentEvent("FileUploadQueue", "change:itemStatus", {
  props: { items, adapter },
  onEvent(context) {
    expectType<FileUploadQueueItemStatusTransitionContext<"sample", Receipt>>(context);
    expectType<"sample">(context.detail.id);
    if (context.current === "succeeded") expectType<Receipt>(context.detail.receipt);
  },
});
const actionResult = useComponentEvent("AsyncAction", "change:status", {
  props: { work },
  select: context => context.current === "succeeded" ? context.detail.result : undefined,
  onEvent: context => expectType<AsyncActionStatusTransitionContext<string>>(context),
});
expectType<string | undefined>(actionResult.latest.value);
const copy = useComponentEvent("CopyToClipboard", "change:status");
expectType<CopyToClipboardStatusTransitionContext | undefined>(copy.latest.value);
const fullscreen = useComponentEvent("Fullscreen", "change:active");
expectType<FullscreenActiveTransitionContext | undefined>(fullscreen.latest.value);
const image = useComponentEvent("Image", "change:status");
expectType<ImageLoadStatusTransitionContext | undefined>(image.latest.value);
const infinite = useComponentEvent("InfiniteScroll", "change:status");
expectType<InfiniteScrollLoadStatusTransitionContext | undefined>(infinite.latest.value);
const spy = useComponentEvent("ScrollSpy", "change:activeId");
expectType<ScrollSpyActiveIdTransitionContext | undefined>(spy.latest.value);
const timer = useComponentEvent("Timer", "change:running");
expectType<TimerRunningTransitionContext | undefined>(timer.latest.value);
const button = useComponentEvent("Button", "click");
expectType<MouseEvent | undefined>(button.latest.value);

type TableRoot = InstanceType<ReturnType<typeof createDataTableComponents>["Root"]>["$props"];
type GridRoot = InstanceType<ReturnType<typeof createDataGridComponents>["Root"]>["$props"];
type TableCommand = Parameters<NonNullable<TableRoot["onDispatch:command"]>>[0];
type GridCommand = Parameters<NonNullable<GridRoot["onDispatch:command"]>>[0];
const table = useComponentEvent("DataTable", "dispatch:command");
expectType<TableCommand | undefined>(table.latest.value);
const tableError = useComponentEvent("DataTable", "report:error");
expectType<Parameters<NonNullable<TableRoot["onReport:error"]>>[0] | undefined>(tableError.latest.value);
const grid = useComponentEvent("DataGrid", "dispatch:command");
expectType<GridCommand | undefined>(grid.latest.value);
const gridError = useComponentEvent("DataGrid", "report:error");
expectType<Parameters<NonNullable<GridRoot["onReport:error"]>>[0] | undefined>(gridError.latest.value);

const inputHandlers = defineComponentHandlers("FileInput", {
  "update:modelValue": files => expectType<readonly File[]>(files),
  "accept:selection": ({ value, detail }) => { expectType<readonly File[]>(value); expectType<string>(detail.source); },
  "reject:selection": ({ error }) => expectType<string>(error.code),
});
// @ts-expect-error The legacy event key is outside the FileInput event map.
useComponentEvent("FileInput", "dragging-change");
// @ts-expect-error Bindings use event names.
useComponentEvent("FileInput", "onChange:dragState");
// @ts-expect-error The callback receives a drag transition context.
useComponentEvent("FileInput", "change:dragState", { onEvent: (_context: TimerRunningTransitionContext) => {} });
// @ts-expect-error The selector receives the same drag transition context as the callback.
useComponentEvent("FileInput", "change:dragState", { select: (context: TimerRunningTransitionContext) => context.current });
// @ts-expect-error The last event is read-only.
latest.value = undefined;
// @ts-expect-error File changes belong to FileUpload.
useComponentEvent("FileInput", "change:file");
// @ts-expect-error Unknown component names have no public event contract.
useComponentEvent("MissingComponent", "click");
</script>

<template>
  <UIFileInput v-bind="{ ...inputHandlers, ...dragBindings }" />
  <UIFileUpload v-bind="{ ...upload.bindings, ...fileChange.bindings }"
    @change:status="expectType<FileUploadStatusTransitionContext<Receipt>>($event)" />
  <UIFileUploadQueue v-bind="queue.bindings" />
  <UIAsyncAction v-bind="actionResult.bindings"><template #default="{}" /></UIAsyncAction>
  <UICopyToClipboard v-bind="copy.bindings" value="hello"><template #default="{}" /></UICopyToClipboard>
  <UIFullscreen v-bind="fullscreen.bindings"><template #default="{}" /></UIFullscreen>
  <UIImage v-bind="image.bindings" alt="Image" />
  <UIInfiniteScroll v-bind="infinite.bindings" :source="source"><template #default="{}" /></UIInfiniteScroll>
  <UIScrollSpy v-bind="spy.bindings" :sections="[]"><template #default="{}" /></UIScrollSpy>
  <UITimer v-bind="timer.bindings" @change:running="expectType<TimerRunningTransitionContext>($event)" />
  <UIDataTable label="Table" :data="tableData" v-bind="{ ...table.bindings, ...tableError.bindings }" @dispatch:command="expectType<TableCommand>($event)" />
  <UIDataGrid label="Grid" :data="tableData" v-bind="{ ...grid.bindings, ...gridError.bindings }" />
  <UIButton v-bind="button.bindings" label="Button" />
</template>
