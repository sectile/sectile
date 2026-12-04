<script setup lang="ts">
import { ref } from "vue";
import Example from "./SharedOverlayLifecycleExampleDemo.vue";
import source from "./SharedOverlayLifecycleExampleDemo.vue?example-code&raw";

const open = ref(false);
const target = ref<string>();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <Example v-model:open="open" v-model:target="target" />
    <template #footer>
      <output>패널 {{ open ? "열림" : "닫힘" }}, 마지막 대상 {{ target ?? "없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
