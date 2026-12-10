<script setup lang="ts">
import { ref } from "vue";
import Example from "./FormFieldSelectorExampleDemo.vue";
import source from "./FormFieldSelectorExampleDemo.vue?example-code&raw";

const selected = ref(false);


defineOptions({ inheritAttrs: false });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:selected="selected" />
    <template #footer><output>{{ selected ? "필드를 방문했습니다." : "아직 입력을 시작하지 않았습니다." }}</output></template>
  </PlaygroundExample>
</template>
