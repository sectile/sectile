<script setup lang="ts">
import { ref } from "vue";
import Example from "./sources/number-field.vue";

const units = ["cm", "mm"].map(value => ({ value, label: value }));

const length = ref<string | null>("12.5");

const unit = ref<string | null>("cm");

const clearable = ref(true);

const readonly = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="unit">
        <UISelect v-model="unit" :options="units" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <UISwitch variant="outline" v-model="clearable" size="sm" label="clearable" />
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
    </template>
    <Example v-model:unit="unit" v-model:clearable="clearable" v-model:readonly="readonly" v-model:length="length" />
    <template #footer><output>확정한 숫자 <strong>{{ length ?? "없음" }}</strong></output></template>
  </PlaygroundExample>
</template>
