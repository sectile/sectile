<script setup lang="ts">
import { ref } from "vue";

const options = [
  { value: "seoul", label: "서울" },
  { value: "los-angeles", label: "로스앤젤레스" },
  { value: "buenos-aires", label: "부에노스아이레스" },
];

const city = ref<string | null>("seoul");

const matchTrigger = defineModel<boolean>("matchTrigger", { default: false });
</script>

<template>
  <UISelect v-model="city" label="기준 도시" :options="options" :content-width="matchTrigger ? 'trigger' : 'fit'" />
</template>
