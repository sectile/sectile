<script setup lang="ts">
import { shallowRef } from "vue";
import Example from "../sources/file-input-count.vue";

const attachments = shallowRef<InstanceType<typeof import("#components").UIFileInput> | null>(null);

function choose(count: number) {
  const files = Array.from({ length: count }, (_, index) => new File(["첨부"], `자료 ${index + 1}.txt`, { type: "text/plain" }));
  attachments.value?.selectFiles(files);
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="choose(2)">파일 2개 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="choose(3)">파일 3개 선택</UIButton>
    </template>
    <Example v-model:attachments="attachments" />
  </PlaygroundExample>
</template>
