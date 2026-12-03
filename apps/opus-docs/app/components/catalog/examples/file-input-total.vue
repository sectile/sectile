<script setup lang="ts">
import { useTemplateRef } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const attachments = useTemplateRef("attachments");
const attributes = { label: "첨부 파일", multiple: true, maxTotalSize: 2048, hint: "선택한 파일을 합해 최대 2 KB" };
const code = vueExampleCode("UIFileInput", { script: [], attributes });

function choose(each: number) {
  const files = ["원고.txt", "수정 사항.txt"].map((name) => new File(["a".repeat(each)], name, { type: "text/plain" }));
  attachments.value?.selectFiles(files);
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :code="code">
    <template #header>
      <UIButton size="sm" variant="outline" @click="choose(768)">합계 1.5 KB 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="choose(1536)">합계 3 KB 선택</UIButton>
    </template>
    <UIFileInput ref="attachments" v-bind="attributes" />
  </PlaygroundExample>
</template>
