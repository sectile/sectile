<script setup lang="ts">
import { ref } from "vue";
import Example from "./ButtonToggleExampleDemo.vue";
import source from "./ButtonToggleExampleDemo.vue?example-code&raw";

const readonly = ref(false);

const disabled = ref(false);
</script>

<template>
  <PlaygroundExample id="ToggleButton" title="토글 상태 연결" description="v-model로 켜짐 상태를 연결하면 aria-pressed가 함께 바뀝니다." :source="source">
    <template #header>
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
      <UISwitch variant="outline" v-model="disabled" size="sm" label="disabled" />
    </template>
    <Example v-model:readonly="readonly" v-model:disabled="disabled" />
  </PlaygroundExample>
</template>
