<script lang="ts">
type EventName = "dragState" | "update:modelValue" | "select" | "reject"
export type TraceEntry = { sequence: number; name: EventName; detail: string }

type FileInputInstance = InstanceType<typeof import("#components").UIFileInput>;
export type DragChange = Extract<Parameters<NonNullable<FileInputInstance["$props"]["transition"]>>[0], { name: "dragState" }>;
</script>

<script setup lang="ts">
import { defineComponentHandlers, useComponentTransition } from "@connextable/ui";
import { watch } from "vue";

const input = defineModel<FileInputInstance | null>("input", { default: null });
const dragChange = defineModel<DragChange>("dragChange");

const { latest, transition } = useComponentTransition("UIFileInput", "dragState")

const disabled = defineModel<boolean>("disabled", { default: false });

const trace = defineModel<TraceEntry[]>("trace", { default: () => [] });

watch(latest, change => {
  if (!change) return
  dragChange.value = change
  const { previous, current, reason } = change
  record("dragState", `${previous} → ${current} (${reason})`)
}, { flush: "sync" })

function record(name: EventName, detail: string) {
  trace.value.push({ sequence: trace.value.length + 1, name, detail })
}

function describeFiles(files: readonly File[]) {
  return files.map(file => `${file.name} (${file.size} B)`).join(", ") || "선택한 파일 없음"
}

const selectionBindings = defineComponentHandlers("UIFileInput", {
  "update:modelValue": files => record("update:modelValue", describeFiles(files)),
  "select": ({ value, detail }) => record("select", `${describeFiles(value)} / ${detail.source}`),
  "reject": ({ error }) => record("reject", error.code),
})
</script>

<template>
  <UIFileInput v-bind="selectionBindings" ref="input" :transition class="file-input-events__input" :disabled label="검토 파일" variant="card" accept="text/plain" :max-file-size="64" />
</template>

<style scoped>
.file-input-events__input { inline-size: min(100%, 32rem); }
</style>
