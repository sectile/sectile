<script setup lang="ts">
import { UIListbox } from "@connextable/ui";
import { ref } from "vue";

const options = [
  { value: "production", label: "운영" },
  { value: "staging", label: "검증" },
  { value: "development", label: "개발" },
];

const selected = ref('production');
</script>

<template>
  <UIListbox v-model="selected" :options="options" :text-value="id => id" label="실행 환경" />
</template>
