<script setup lang="ts">
import { shallowRef } from "vue";
import Example, { maxTags } from "../sources/tags-input-limit.vue";

const topics = shallowRef<readonly string[]>(["기획"]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:topics="topics" />
    <template #footer><output>{{ topics.length }} / {{ maxTags }}개</output></template>
  </PlaygroundExample>
</template>
