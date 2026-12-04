<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { items } from "../sources/virtual-grid-compare.vue";

const chosen = ref<number[]>([]);

const total = computed(() => chosen.value.reduce((sum, id) => sum + items[id - 1]!.weight, 0));
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:chosen="chosen" />
    <template #footer><output aria-live="polite">{{ chosen.length }}개 선택, 합계 {{ total }}g</output></template>
  </PlaygroundExample>
</template>
