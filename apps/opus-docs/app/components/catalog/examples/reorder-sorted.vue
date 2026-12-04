<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/reorder-sorted.vue";

const byName = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="byName" variant="outline" size="sm" label="이름순 정렬" />
    </template>
    <Example v-model:by-name="byName" />
  </PlaygroundExample>
</template>
