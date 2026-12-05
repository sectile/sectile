<script lang="ts">
export const initialTags = ["Vue", "DOM", "접근성"];
</script>

<script setup lang="ts">
import { computed } from "vue";

const tags = defineModel<readonly string[]>("tags", { default: () => [...initialTags] });

const reorderable = defineModel<boolean>("reorderable", { default: false });

const attributes = computed(() => ({
  label: "프로젝트 기술",
  placeholder: "기술 추가",
  reorderable: reorderable.value || undefined,
}));
</script>

<template>
  <UITagsInput v-model="tags" v-bind="attributes" />
</template>
