<script setup lang="ts">
import { ref } from "vue";
import Example, { options } from "./SelectBasicExampleDemo.vue";
import source from "./SelectBasicExampleDemo.vue?example-code&raw";

const density = ref<string | null>("comfortable");

const clearable = ref(true);

const readonly = ref(false);
</script>

<template>
  <PlaygroundExample id="select-example" title="항목 선택과 해제" description="options로 선택지를 전달합니다. clearable을 켜면 선택을 지워 미선택 상태로 돌아갈 수 있습니다." :source="source">
    <template #header>
      <UISwitch variant="outline" v-model="clearable" size="sm" label="clearable" />
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
    </template>
    <Example v-model:clearable="clearable" v-model:readonly="readonly" v-model:density="density" />
    <template #footer><output>{{ options.find(option => option.value === density)?.label ?? "선택 없음" }}</output></template>
  </PlaygroundExample>
</template>
