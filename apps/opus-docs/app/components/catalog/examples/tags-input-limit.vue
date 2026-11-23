<script setup lang="ts">
import { UITagsInput } from "@connextable/ui";
import { shallowRef } from "vue";

const topics = shallowRef<readonly string[]>(["기획"]);
const maxTags = 2;
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UITagsInput v-model="topics" :max-tags="maxTags" label="주제" placeholder="주제 추가" />
    <template #footer><output>{{ topics.length }} / {{ maxTags }}개</output></template>
  </PlaygroundExample>
</template>
