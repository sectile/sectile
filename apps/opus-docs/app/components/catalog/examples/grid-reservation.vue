<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/grid-reservation.vue";

const selection = ref<string | null>(null);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selection="selection" />
    <template #footer><output aria-live="polite">{{ selection ? `${selection} 선택됨` : "예약 가능한 시간을 선택하세요." }}</output></template>
  </PlaygroundExample>
</template>
