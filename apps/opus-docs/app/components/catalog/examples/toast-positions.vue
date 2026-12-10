<script setup lang="ts">
import { ref } from "vue";
import Example, { positions } from "../sources/toast-positions.vue";

const selected = ref<string | null>("bottom-end");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="화면 위치">
        <UISelect v-model="selected" :options="positions" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
    </template>
    <Example v-model:selected="selected" />
  </PlaygroundExample>
</template>
