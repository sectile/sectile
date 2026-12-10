<script setup lang="ts">
import { shallowRef } from "vue";
import Example from "../sources/virtual-list-range-source.vue";

const cache = shallowRef(new Map<number, string>());
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:cache="cache" />
    <template #footer><output>{{ cache.size }}건을 받아 두었습니다.</output></template>
  </PlaygroundExample>
</template>
