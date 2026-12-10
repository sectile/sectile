<script setup lang="ts">
import { ref } from "vue";
import Example, { orientations } from "./sources/slider.vue";

const value = ref("40");

const options = orientations.map(value => ({ value, label: value }));

const orientation = ref<string | null>("horizontal");

const readonly = ref(false);

const rightToLeft = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="orientation">
        <UISelect v-model="orientation" :options="options" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
      <UISwitch v-model="rightToLeft" variant="outline" size="sm" label="오른쪽에서 왼쪽" />
    </template>
    <Example v-model:orientation="orientation" v-model:readonly="readonly" v-model:right-to-left="rightToLeft" v-model:value="value" />
    <template #footer><output>밝기 <strong>{{ value }}%</strong></output></template>
  </PlaygroundExample>
</template>
