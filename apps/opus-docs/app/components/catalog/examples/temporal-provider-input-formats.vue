<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/temporal-provider-input-formats.vue";

const custom = ref(true);

const submitted = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="custom" variant="outline" size="sm" label="사용자 지정 서식" />
    </template>
    <Example v-model:custom="custom" v-model:submitted="submitted" />
    <template #footer><output aria-label="제출 데이터"><code v-if="submitted">{{ submitted }}</code></output></template>
  </PlaygroundExample>
</template>
