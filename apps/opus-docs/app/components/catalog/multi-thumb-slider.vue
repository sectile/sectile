<script setup lang="ts">
import { ref } from "vue";
import Example, { orientations } from "./sources/multi-thumb-slider.vue";

const options = orientations.map(value => ({ value, label: value }));

const orientation = ref<string | null>("horizontal");

const rightToLeft = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="orientation">
        <UISelect v-model="orientation" :options="options" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <UISwitch v-model="rightToLeft" variant="outline" size="sm" label="오른쪽에서 왼쪽" />
    </template>
    <Example v-model:orientation="orientation" v-model:right-to-left="rightToLeft" />
  </PlaygroundExample>
</template>
