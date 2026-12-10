<script setup lang="ts">
import { ref } from "vue";
import Example, { units } from "../sources/date-time-picker-bounds.vue";

const unit = ref<(typeof units)[number]["value"] | null>("minute");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="시간 선택 단위">
        <UISelect v-model="unit" :options="units" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
    </template>
    <Example v-model:unit="unit" />
  </PlaygroundExample>
</template>
