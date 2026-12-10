<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { roles } from "../sources/dialog-steps.vue";

const assigned = ref("viewer");

const currentRole = computed(() => roles.find(role => role.value === assigned.value)!);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:assigned="assigned" />
    <template #footer><output>정지우 님의 현재 보고서 권한 {{ currentRole.label }}</output></template>
  </PlaygroundExample>
</template>
