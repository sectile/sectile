<script setup lang="ts">
import { ref } from "vue";
import Example from "./FormSelectorExampleDemo.vue";
import source from "./FormSelectorExampleDemo.vue?example-code&raw";

const selected = ref(false);


defineOptions({ inheritAttrs: false });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:selected="selected" />
    <template #footer><output>{{ selected ? "변경 사항이 있습니다." : "변경 사항이 없습니다." }}</output></template>
  </PlaygroundExample>
</template>
