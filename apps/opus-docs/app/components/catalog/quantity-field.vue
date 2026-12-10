<script setup lang="ts">
import { ref } from "vue";
import Example from "./sources/quantity-field.vue";

const length = ref<{ value: string; unit: string } | null>({ value: "1.25", unit: "metre" });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:length="length" />
    <template #footer>
      <output v-if="length">확정한 수치 <code>{{ length.value }}</code>, 단위 <code>{{ length.unit }}</code></output>
      <output v-else>확정한 수량 없음</output>
    </template>
  </PlaygroundExample>
</template>
