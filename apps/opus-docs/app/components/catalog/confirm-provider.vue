<script setup lang="ts">
import { computed } from "vue";
import Example, { drafts } from "./sources/confirm-provider.vue";

const removedIDs = defineModel<readonly string[]>("removedIDs", { default: () => [] });

const rows = computed(() => drafts.filter(draft => !removedIDs.value.includes(draft)));
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:removed-i-ds="removedIDs" />
    <template #footer><output>남은 초안 {{ rows.length }}개</output></template>
  </PlaygroundExample>
</template>
