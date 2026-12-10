<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/spin-button-draft.vue";

const amount = ref("24");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:amount="amount" />
    <template #footer><output>확정 시간 <strong>{{ amount }}분</strong></output></template>
  </PlaygroundExample>
</template>
