<script setup lang="ts">
import { ref } from "vue";
import Example from "./IconButtonExampleDemo.vue";
import source from "./IconButtonExampleDemo.vue?example-code&raw";

const spinners = [
  { value: "default", label: "기본 스피너" },
  { value: "arc", label: "원호" },
  { value: "wave", label: "물결" },
];

const spinnerValue = ref<string | null>("default");

const loading = ref(true);
</script>

<template>
  <PlaygroundExample id="icon-button-loading" title="로딩 표시 바꾸기" description="로딩 중에는 아이콘 자리에 스피너가 표시됩니다. loading 슬롯으로 진행 표시를 바꿀 수 있습니다." :source="source">
    <template #header>
      <UISwitch variant="outline" v-model="loading" label="loading" size="sm" />
      <PlaygroundExampleControl v-if="loading" v-slot="{ labelId }" label="진행 표시">
        <UISelect v-model="spinnerValue" :options="spinners" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
    </template>
    <Example :loading="loading" :spinner-value="spinnerValue" />
  </PlaygroundExample>
</template>
