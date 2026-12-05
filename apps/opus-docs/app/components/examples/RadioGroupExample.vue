<script setup lang="ts">
import { ref } from "vue";
import Example, { options } from "./RadioGroupExampleDemo.vue";
import source from "./RadioGroupExampleDemo.vue?example-code&raw";

const density = ref("compact");

const horizontal = ref(false);

const readonly = ref(false);

const disabled = ref(false);
</script>

<template>
  <PlaygroundExample id="radio-example" title="한 항목 선택"
    description="가로 배치에서는 <kbd>←</kbd>와 <kbd>→</kbd>로 이동합니다. 읽기 전용과 전체 그룹 비활성을 켜서 선택 동작도 비교할 수 있습니다." wide :source="source">
    <template #header>
      <UISwitch variant="outline" v-model="horizontal" size="sm" label="가로 배치" />
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
      <UISwitch variant="outline" v-model="disabled" size="sm" label="disabled" />
    </template>
    <Example v-model="density" v-model:horizontal="horizontal" v-model:readonly="readonly" v-model:disabled="disabled" />
    <template #footer><output>{{ options.find(option => option.value === density)?.label ?? "선택 없음" }}</output></template>
  </PlaygroundExample>
</template>
