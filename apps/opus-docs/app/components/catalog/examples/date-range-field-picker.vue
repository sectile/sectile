<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/date-range-field-picker.vue";

const picker = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="picker" size="sm" variant="outline" label="달력 선택" />
    </template>
    <Example v-model:picker="picker" />
  </PlaygroundExample>
</template>
