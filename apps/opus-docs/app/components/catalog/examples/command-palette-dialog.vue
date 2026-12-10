<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/command-palette-dialog.vue";

const selected = ref("선택한 명령 없음");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected="selected" />
    <template #footer><output>{{ selected }}</output></template>
  </PlaygroundExample>
</template>
