<script setup lang="ts">
import { useTemplateRef } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const attachment = useTemplateRef("attachment");
const attributes = { label: "첨부 문서", variant: "card", maxFileSize: 1024, hint: "파일당 최대 1 KB" } as const;
const code = vueExampleCode("UIFileInput", { script: [], attributes });

function sample(bytes: number) {
  attachment.value?.selectFiles([new File(["a".repeat(bytes)], `메모-${bytes}B.txt`, { type: "text/plain" })]);
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :code="code">
    <template #header>
      <UIButton size="sm" variant="outline" @click="sample(600)">600 B 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="sample(2048)">2 KB 선택</UIButton>
    </template>
    <UIFileInput ref="attachment" v-bind="attributes" />
  </PlaygroundExample>
</template>
