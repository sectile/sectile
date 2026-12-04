<script setup lang="ts">
import { ref } from "vue";
import Example from "./sources/quantity-field.vue";

const length = ref<{ value: string; unit: string } | null>({ value: "1.25", unit: "metre" });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:length="length" />
    <template #footer><output>확정한 길이 <strong>{{ length ? `${length.value} m` : "없음" }}</strong></output></template>
  </PlaygroundExample>
</template>
