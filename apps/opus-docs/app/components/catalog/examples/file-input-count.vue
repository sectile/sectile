<script setup lang="ts">
import { useTemplateRef } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const attachments = useTemplateRef("attachments");
const attributes = { label: "첨부 파일", multiple: true, maxFiles: 2, hint: "최대 2개" };
const code = vueExampleCode("UIFileInput", { script: [], attributes });

function choose(count: number) {
  const files = Array.from({ length: count }, (_, index) => new File(["첨부"], `자료 ${index + 1}.txt`, { type: "text/plain" }));
  attachments.value?.selectFiles(files);
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :code="code">
    <template #header>
      <UIButton size="sm" variant="outline" @click="choose(2)">파일 2개 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="choose(3)">파일 3개 선택</UIButton>
    </template>
    <UIFileInput ref="attachments" v-bind="attributes" />
  </PlaygroundExample>
</template>
