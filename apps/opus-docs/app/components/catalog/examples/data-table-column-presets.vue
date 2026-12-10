<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/data-table-column-presets.vue";

const views = [
  { value: "packing", label: "출고 준비" },
  { value: "tracking", label: "배송 추적" },
];

const view = ref("packing");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="열 프리셋">
        <UISelect v-model="view" :options="views" :aria-labelledby="labelId" size="sm" />
      </PlaygroundExampleControl>
    </template>
    <Example v-model:view="view" />
  </PlaygroundExample>
</template>
