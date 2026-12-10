<script setup lang="ts">
import { ref } from "vue";
import Example, { initialValue } from "./sources/editable.vue";

const text = ref(initialValue);

const readonly = ref(false);

const submitOnBlur = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch variant="outline" v-model="submitOnBlur" size="sm" label="submit-on-blur" />
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
    </template>
    <Example v-model:submit-on-blur="submitOnBlur" v-model:readonly="readonly" v-model:text="text" />
    <template #footer><output>확정한 이름 <strong>{{ text || "없음" }}</strong></output></template>
  </PlaygroundExample>
</template>
