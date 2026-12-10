<script setup lang="ts">
import { shallowRef } from "vue";
import Example from "../sources/file-input-accept.vue";

const attachment = shallowRef<InstanceType<typeof import("#components").UIFileInput> | null>(null);

const csv = new File(["번호,현황\n1,완료"], "진행 현황.csv", { type: "text/csv" });

const text = new File(["진행 현황"], "진행 현황.txt", { type: "text/plain" });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="attachment?.selectFiles([csv])">CSV 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="attachment?.selectFiles([text])">TXT 선택</UIButton>
    </template>
    <Example v-model:attachment="attachment" />
  </PlaygroundExample>
</template>
