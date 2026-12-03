<script setup lang="ts">
import { ref } from "vue";

const options = [
  { value: "seoul", label: "서울" },
  { value: "los-angeles", label: "로스앤젤레스" },
  { value: "buenos-aires", label: "부에노스아이레스" },
];
const city = ref<string | null>("seoul");
const matchTrigger = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="matchTrigger" variant="outline" size="sm" label="트리거와 같은 폭" />
    </template>
    <UISelect v-model="city" label="기준 도시" :options="options" :content-width="matchTrigger ? 'trigger' : 'fit'" />
  </PlaygroundExample>
</template>
