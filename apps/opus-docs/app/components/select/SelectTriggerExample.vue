<script setup lang="ts">
import { ref } from "vue";

const options = [
  { value: "recent", label: "최근 수정순" },
  { value: "name", label: "이름순" },
];
const order = ref<string | null>("recent");
const soft = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="soft" variant="outline" size="sm" label="채워진 배경" />
    </template>
    <UISelect v-model="order" label="정렬 기준" :options="options" :variant="soft ? 'soft' : 'outline'" />
  </PlaygroundExample>
</template>
