<script setup lang="ts">
import { ref } from "vue";
import Example, { environments } from "./sources/listbox.vue";

const selected = ref("production");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model="selected" />
    <template #footer><output>{{ environments.find(option => option.value === selected)?.label ?? "선택 없음" }}</output></template>
  </PlaygroundExample>
</template>
