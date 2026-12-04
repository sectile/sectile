<script setup lang="ts">
import { ref } from "vue";
import Example, { durations } from "../sources/toast-persistent.vue";

const selected = ref<string | null>("short");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="표시 시간">
        <UISelect v-model="selected" :options="durations" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
    </template>
    <Example v-model:selected="selected" />
  </PlaygroundExample>
</template>
