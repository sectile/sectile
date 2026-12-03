<script setup lang="ts">
import { defineComponent, type PropType } from "vue";
import type { FileUploadFileTransitionContext, StateTransitionContext, TransitionHandler } from "@connextable/ui";

function expectType<T>(_value: T) {}

const adapter = () => ({ result: Promise.resolve({ uploaded: 1 }) });
const file = new File(["contents"], "sample.txt");
const items = [{ id: "sample", file }] as const;
const work = async (input: number) => String(input);
const upload = useComponentTransition("FileUpload");
const selected = useComponentTransition("UIFileUpload", "file");
expectType<FileUploadFileTransitionContext | undefined>(selected.latest.value);
expectType<"file" | "status" | undefined>(upload.latest.value?.name);
const maybeFile = useComponentTransition("FileUpload", Math.random() > 0.5 ? "file" : undefined);
if (maybeFile.latest.value?.name === "status") expectType<string>(maybeFile.latest.value.reason);
expectType<boolean | undefined>(useComponentTransition("Fullscreen", "active").latest.value?.current);
expectType<boolean | undefined>(useComponentTransition("Timer", "running").latest.value?.current);
expectType<string | null | undefined>(useComponentTransition("ScrollSpy", "activeId").latest.value?.current);
expectType<string | null | undefined>(useComponentTransition("Listbox", "highlightedValue").latest.value?.current);
// @ts-expect-error Model updates are Vue events.
useComponentTransition("FileUpload", "update:modelValue");
// @ts-expect-error Button has no transition prop.
useComponentTransition("Button");
// @ts-expect-error File data must match the name.
upload.transition({ name: "file", previous: null, current: "queued", reason: "prop" });
// @ts-expect-error latest is read-only.
upload.latest.value = undefined;

type PreviewTransitions = {
  selection: StateTransitionContext<number, "keyboard"> & { detail: { index: number } };
};
const Preview = defineComponent({
  props: { transition: Function as PropType<TransitionHandler<PreviewTransitions>> },
  render: () => null,
});
const preview = useComponentTransition(Preview, "selection");
expectType<number | undefined>(preview.latest.value?.detail.index);
preview.transition({ name: "selection", previous: 0, current: 1, reason: "keyboard", detail: { index: 1 } });
</script>

<template>
  <UIFileUpload :file :adapter :transition="selected.transition" />
  <UIFileUpload :file :adapter :transition="change => {
    if (change.name === 'status' && change.current === 'succeeded') expectType<number>(change.detail.receipt.uploaded);
  }" />
  <UIFileUploadQueue :items :adapter :transition="change => {
    expectType<'sample'>(change.detail.id);
    if (change.current === 'succeeded') expectType<number>(change.detail.receipt.uploaded);
  }" />
  <UIAsyncAction :work :transition="change => {
    if (change.current === 'succeeded') expectType<string>(change.detail.result);
  }"><template #default="{}" /></UIAsyncAction>
  <Preview :transition="preview.transition" />
</template>
