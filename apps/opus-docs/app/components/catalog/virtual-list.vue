<script setup lang="ts">
import { ref } from "vue";
import Example, { rowCount, number } from "./sources/virtual-list.vue";

const visible = ref({ first: 1, last: 1, rendered: 0 });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:visible="visible" />
    <template #footer>
      <output>전체 {{ number.format(rowCount) }}건 중 {{ number.format(visible.first) }}–{{ number.format(visible.last) }}번 표시, DOM {{ visible.rendered }}행 렌더링</output>
    </template>
  </PlaygroundExample>
</template>
