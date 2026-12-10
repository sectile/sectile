<script setup lang="ts">
import Example, { total, trend, number } from "../sources/chart-pareto.vue";
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example />
    <template #footer>
      <output>전체 {{ total }}건 중 상위 3개 원인이 {{ number.format(trend[2]!.percent) }}%를 차지합니다.</output>
    </template>
  </PlaygroundExample>
</template>
