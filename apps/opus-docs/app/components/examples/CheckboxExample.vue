<script setup lang="ts">
import { type CheckboxValue } from "@connextable/ui";
import { ref } from "vue";
import Example from "./CheckboxExampleDemo.vue";
import source from "./CheckboxExampleDemo.vue?example-code&raw";

const checked = ref<CheckboxValue>(false);

const disabled = ref(false);

const readonly = ref(false);
</script>

<template>
  <PlaygroundExample id="checkbox-example" title="체크 상태 바꾸기"
    description="체크 상태를 바꾼 뒤 읽기 전용과 비활성을 각각 켜서 클릭과 키보드 동작을 비교합니다." :source="source">
    <template #header>
      <UISwitch variant="outline" v-model="disabled" size="sm" label="disabled" />
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
    </template>
    <Example v-model:disabled="disabled" v-model:readonly="readonly" v-model:checked="checked" />
    <template #footer><output>{{ checked ? "알림 켜짐" : "알림 꺼짐" }}</output></template>
  </PlaygroundExample>
</template>
