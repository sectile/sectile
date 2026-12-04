<script setup lang="ts">
import { ref } from "vue";
import Example, { placements } from "../sources/popover-directions.vue";

const selected = ref<string | null>("bottom");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="열리는 방향">
        <UISelect v-model="selected" :options="placements" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
    </template>
    <Example v-model:selected="selected" />
  </PlaygroundExample>
</template>
