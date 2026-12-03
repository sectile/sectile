<script setup lang="ts">
import { useTemplateRef } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const attachment = useTemplateRef("attachment");
const attributes = { label: "CSV 파일", accept: ".csv,text/csv", hint: "CSV 파일만 선택할 수 있습니다." };
const code = vueExampleCode("UIFileInput", { script: [], attributes });
const csv = new File(["번호,현황\n1,완료"], "진행 현황.csv", { type: "text/csv" });
const text = new File(["진행 현황"], "진행 현황.txt", { type: "text/plain" });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :code="code">
    <template #header>
      <UIButton size="sm" variant="outline" @click="attachment?.selectFiles([csv])">CSV 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="attachment?.selectFiles([text])">TXT 선택</UIButton>
    </template>
    <UIFileInput ref="attachment" v-bind="attributes" />
  </PlaygroundExample>
</template>
