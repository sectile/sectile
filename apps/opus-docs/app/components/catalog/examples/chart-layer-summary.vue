<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { current, referenceWeeks } from "../sources/chart-layer-summary.vue";

const compareEarlier = ref(false);

const reference = computed(() => compareEarlier.value ? referenceWeeks.earlier : referenceWeeks.previous);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="compareEarlier" variant="outline" size="sm" label="지지난주와 비교" />
    </template>
    <Example :reference />
    <template #footer>
      <output><strong>월요일</strong> 이번 주 {{ current[0]?.count }}건, {{ reference.label }} {{ reference.data[0]?.count }}건</output>
    </template>
  </PlaygroundExample>
</template>
