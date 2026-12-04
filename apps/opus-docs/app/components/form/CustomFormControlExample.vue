<script setup lang="ts">
import { ref } from "vue";
import Example from "./CustomFormControlExampleDemo.vue";
import source from "./CustomFormControlExampleDemo.vue?example-code&raw";

const readonly = ref(false);

const disabled = ref(false);

const message = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <template #header>
      <UISwitch v-model="readonly" label="읽기 전용" size="sm" variant="outline" />
      <UISwitch v-model="disabled" label="비활성" size="sm" variant="outline" />
    </template>
    <Example v-model:readonly="readonly" v-model:disabled="disabled" v-model:message="message" />
    <template #footer><output>{{ message }}</output></template>
  </PlaygroundExample>
</template>
