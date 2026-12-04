<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref, shallowRef } from "vue";
import Example from "../sources/file-input-submit.vue";

const input = shallowRef<InstanceType<typeof import("#components").UIFileInput> | null>(null);

const submitted = ref("");

const selectSampleHandlers = defineComponentHandlers("Button", {
  click() {
    input.value?.selectFiles([new File(["검토용 메모"], "review.txt", { type: "text/plain" })]);
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" v-bind="selectSampleHandlers">샘플 파일 선택</UIButton>
    </template>
    <Example v-model:submitted="submitted" v-model:input="input" />
    <template #footer><output>{{ submitted }}</output></template>
  </PlaygroundExample>
</template>
