<script setup lang="ts">
import { ref } from "vue";
import Example, { icons, sizes } from "./IconButtonExampleDemo.vue";
import source from "./IconButtonExampleDemo.vue?example-code&raw";

const sizeOptions = sizes.map(value => ({ value, label: value }));

const spinners = [
  { value: "default", label: "기본 스피너" },
  { value: "arc", label: "원호" },
  { value: "wave", label: "물결" },
];

const iconValue = ref<string | null>("RefreshCw");

const sizeValue = ref<string | null>("md");

const spinnerValue = ref<string | null>("default");

const loading = ref(false);
</script>

<template>
  <PlaygroundExample id="button-icon-only" title="아이콘 전용 버튼" description="아이콘 하나를 전달하고 본문을 비워 두면 원형 버튼이 됩니다. label로 동작 이름을 붙이고, loading 슬롯으로 진행 표시를 바꿀 수 있습니다." :source="source">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="size">
        <UISelect v-model="sizeValue" :options="sizeOptions" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <UISwitch variant="outline" v-model="loading" label="loading" size="sm" />
      <PlaygroundExampleControl v-if="loading" v-slot="{ labelId }" label="진행 표시">
        <UISelect v-model="spinnerValue" :options="spinners" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <PlaygroundExampleControl v-else v-slot="{ labelId }" label="아이콘">
        <UISelect v-model="iconValue" :options="icons" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
    </template>
    <Example v-model:size-value="sizeValue" v-model:loading="loading" v-model:spinner-value="spinnerValue" v-model:icon-value="iconValue" />
  </PlaygroundExample>
</template>
