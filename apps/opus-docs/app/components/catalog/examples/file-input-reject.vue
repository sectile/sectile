<script setup lang="ts">
import { shallowRef } from "vue";
import Example from "../sources/file-input-reject.vue";

const attachment = shallowRef<InstanceType<typeof import("#components").UIFileInput> | null>(null);

function sample(bytes: number) {
  attachment.value?.selectFiles([new File(["a".repeat(bytes)], `메모-${bytes}B.txt`, { type: "text/plain" })]);
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="sample(600)">600 B 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="sample(2048)">2 KB 선택</UIButton>
    </template>
    <Example v-model:attachment="attachment" />
  </PlaygroundExample>
</template>
