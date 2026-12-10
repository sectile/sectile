<script setup lang="ts">
import { computed, ref } from "vue";
import Example from "./sources/pin-input.vue";

const code = ref("123");
const selectedLength = ref<string | null>("6");
const length = computed(() => selectedLength.value === "4" ? 4 : 6);

const lengths = [
  { value: "4", label: "4자리" },
  { value: "6", label: "6자리" },
];

const completed = ref(false);

const mask = ref(false);

const readonly = ref(false);

const disabled = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="length">
        <UISelect v-model="selectedLength" :options="lengths" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <UISwitch variant="outline" v-model="mask" size="sm" label="mask" />
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
      <UISwitch variant="outline" v-model="disabled" size="sm" label="disabled" />
    </template>
    <Example v-model:mask="mask" v-model:readonly="readonly" v-model:disabled="disabled" v-model:completed="completed" v-model:code="code" :length />
    <template #footer><output>{{ completed ? "입력 완료" : `${code.length} / ${length}자리 입력` }}</output></template>
  </PlaygroundExample>
</template>
