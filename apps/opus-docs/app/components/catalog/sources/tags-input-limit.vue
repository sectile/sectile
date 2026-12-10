<script lang="ts">
export const maxTags = 2;
</script>

<script setup lang="ts">
const topics = defineModel<readonly string[]>("topics", { default: () => ["기획"] });
</script>

<template>
  <UITagsInput v-model="topics" :max-tags="maxTags" label="주제" placeholder="주제 추가" />
</template>
