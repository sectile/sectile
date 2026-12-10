<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/checkbox-group-required.vue";

const submitted = ref("");

const succeeded = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:succeeded="succeeded" v-model:submitted="submitted" />
    <template #footer><output><span v-if="succeeded">제출한 채널 {{ submitted }}</span></output></template>
  </PlaygroundExample>
</template>
