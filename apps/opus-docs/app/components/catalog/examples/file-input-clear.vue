<script setup lang="ts">
import { shallowRef } from "vue";
import Example from "../sources/file-input-clear.vue";

const attachment = shallowRef<InstanceType<typeof import("#components").UIFileInput> | null>(null);

const sample = new File(["신규 문서 검토"], "검토 메모.txt", { type: "text/plain" });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="attachment?.selectFiles([sample])">검토 메모 선택</UIButton>
    </template>
    <Example v-model:attachment="attachment" />
  </PlaygroundExample>
</template>
