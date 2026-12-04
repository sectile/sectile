<script setup lang="ts">
import { ref } from "vue";
import Example, { layouts } from "./sources/spin-button.vue";

const count = ref("5");

const layoutOptions = layouts.map(value => ({ value, label: value }));

const layout = ref<string | null>("stepper");

const steps = ["1", "5"].map(value => ({ value, label: value }));

const step = ref<string | null>("1");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="layout">
        <UISelect v-model="layout" :options="layoutOptions" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <PlaygroundExampleControl v-slot="{ labelId }" label="step">
        <UISelect v-model="step" :options="steps" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
    </template>
    <Example v-model:layout="layout" v-model:step="step" v-model:count="count" />
    <template #footer><output>주문 수량 <strong>{{ count }}개</strong></output></template>
  </PlaygroundExample>
</template>
