<script setup lang="ts">
import { vueExampleCode } from "~/utils/vue-example-templates";

const contract = new File(["확정한 납품 일정"], "확정된 납품 일정.txt", { type: "text/plain" });
const files = [contract];
const attributes = { label: "확정된 첨부 파일", hint: "문서가 확정되어 첨부 파일을 변경할 수 없습니다.", readonly: true };
const code = vueExampleCode("UIFileInput", {
  script: ["defineProps<{ files: readonly File[] }>()"],
  attributes: { modelValue: { expression: "files" }, ...attributes },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :code="code">
    <UIFileInput :model-value="files" v-bind="attributes" />
  </PlaygroundExample>
</template>
