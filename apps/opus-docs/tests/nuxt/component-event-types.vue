<script setup lang="ts">
import { useTemplateRef, type WatchStopHandle } from "vue";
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

const input = useTemplateRef("input");
const drag = useComponentEvent(input, "change:dragState");
expectType<FileInputDragTransitionContext | undefined>(drag.value);
const stopDrag = useComponentEvent(input, "change:dragState", context => {
  expectType<FileInputDragTransitionContext>(context);
  expectType<StateTransitionContext<"idle" | "dragging">>(context);
});
expectType<WatchStopHandle>(stopDrag);
const selection = useComponentEvent(input, "accept:selection");
expectType<readonly File[] | undefined>(selection.value?.value);
const selectedFileCount = useComponentEvent(input, "accept:selection", {
  select: ({ value, detail }) => {
    expectType<string>(detail.source);
    return value.length;
  },
});
expectType<number | undefined>(selectedFileCount.value);
useComponentEvent(input, "update:modelValue", files => expectType<readonly File[]>(files));
useComponentEvent(input, "accept:selection", ({ value, detail }) => {
  expectType<readonly File[]>(value); expectType<string>(detail.source);
});
useComponentEvent(input, "reject:selection", ({ error }) => expectType<string>(error.code));

const upload = useTemplateRef("upload");
useComponentEvent(upload, "change:file", context => expectType<FileUploadFileTransitionContext>(context));
useComponentEvent(upload, "change:status", context => expectType<FileUploadStatusTransitionContext<Receipt>>(context));
useComponentEvent(useTemplateRef("queue"), "change:itemStatus", context => {
  expectType<FileUploadQueueItemStatusTransitionContext<"sample", Receipt>>(context);
  expectType<"sample">(context.detail.id);
  if (context.current === "succeeded") expectType<Receipt>(context.detail.receipt);
});
const action = useTemplateRef("action");
useComponentEvent(action, "change:status", context => expectType<AsyncActionStatusTransitionContext<string>>(context));
const actionResult = useComponentEvent(action, "change:status", { select: context => context.current === "succeeded" ? context.detail.result : undefined });
expectType<string | undefined>(actionResult.value);
useComponentEvent(useTemplateRef("copy"), "change:status", context => expectType<CopyToClipboardStatusTransitionContext>(context));
useComponentEvent(useTemplateRef("fullscreen"), "change:active", context => expectType<FullscreenActiveTransitionContext>(context));
useComponentEvent(useTemplateRef("image"), "change:status", context => expectType<ImageLoadStatusTransitionContext>(context));
useComponentEvent(useTemplateRef("infinite"), "change:status", context => expectType<InfiniteScrollLoadStatusTransitionContext>(context));
useComponentEvent(useTemplateRef("spy"), "change:activeId", context => expectType<ScrollSpyActiveIdTransitionContext>(context));
useComponentEvent(useTemplateRef("timer"), "change:running", context => expectType<TimerRunningTransitionContext>(context));

type TableRoot = InstanceType<ReturnType<typeof createDataTableComponents>["Root"]>["$props"];
type GridRoot = InstanceType<ReturnType<typeof createDataGridComponents>["Root"]>["$props"];
type TableCommand = Parameters<NonNullable<TableRoot["onDispatch:command"]>>[0];
type GridCommand = Parameters<NonNullable<GridRoot["onDispatch:command"]>>[0];
const table = useTemplateRef("table");
const grid = useTemplateRef("grid");
useComponentEvent(table, "dispatch:command", context => expectType<TableCommand>(context));
useComponentEvent(table, "report:error", context => expectType<Parameters<NonNullable<TableRoot["onReport:error"]>>[0]>(context));
useComponentEvent(grid, "dispatch:command", context => expectType<GridCommand>(context));
useComponentEvent(grid, "report:error", context => expectType<Parameters<NonNullable<GridRoot["onReport:error"]>>[0]>(context));

const inputHandlers = defineComponentHandlers("FileInput", {
  "onChange:dragState": context => expectType<"idle" | "dragging">(context.current),
  "onUpdate:modelValue": files => expectType<readonly File[]>(files),
  "onAccept:selection": ({ value, detail }) => { expectType<readonly File[]>(value); expectType<string>(detail.source); },
  "onReject:selection": ({ error }) => expectType<string>(error.code),
});
const gridHandlers = defineComponentHandlers("DataGrid", {
  "onDispatch:command": context => expectType<GridCommand>(context),
  "onReport:error": context => expectType<Parameters<NonNullable<GridRoot["onReport:error"]>>[0]>(context),
});

// @ts-expect-error The legacy event key is outside the FileInput event map.
useComponentEvent(input, "dragging-change");
// @ts-expect-error File changes belong to FileUpload.
useComponentEvent(input, "change:file", () => {});
// @ts-expect-error The callback receives a drag transition context.
useComponentEvent(input, "change:dragState", (_context: TimerRunningTransitionContext) => {});
// @ts-expect-error The selector receives the same drag transition context as the callback.
useComponentEvent(input, "change:dragState", { select: (context: TimerRunningTransitionContext) => context.current });
// @ts-expect-error The last event is read-only.
drag.value = undefined;
// @ts-expect-error File changes belong to FileUpload in the ref overload as well.
useComponentEvent(input, "change:file");
// @ts-expect-error Unregistered components have no instance event source.
useComponentEvent(useTemplateRef("button"), "click", () => {});
</script>

<template>
  <UIFileInput ref="input" v-bind="inputHandlers" />
  <UIFileUpload ref="upload" :file="file" :adapter="adapter"
    @change:status="expectType<FileUploadStatusTransitionContext<Receipt>>($event)" />
  <UIFileUploadQueue ref="queue" :items="items" :adapter="adapter" />
  <UIAsyncAction ref="action" :work="work"><template #default="{}" /></UIAsyncAction>
  <UICopyToClipboard ref="copy" value="hello"><template #default="{}" /></UICopyToClipboard>
  <UIFullscreen ref="fullscreen"><template #default="{}" /></UIFullscreen>
  <UIImage ref="image" alt="Image" />
  <UIInfiniteScroll ref="infinite" :source="source"><template #default="{}" /></UIInfiniteScroll>
  <UIScrollSpy ref="spy" :sections="[]"><template #default="{}" /></UIScrollSpy>
  <UITimer ref="timer" @change:running="expectType<TimerRunningTransitionContext>($event)" />
  <UIDataTable ref="table" label="Table" :data="tableData" @dispatch:command="expectType<TableCommand>($event)" />
  <UIDataGrid ref="grid" label="Grid" :data="tableData" v-bind="gridHandlers" />
  <UIButton ref="button" label="Button" />
</template>
