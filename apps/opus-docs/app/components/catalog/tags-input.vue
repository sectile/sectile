<script setup lang="ts">
import { ref } from "vue";
import Example, { initialTags } from "./sources/tags-input.vue";

const tags = ref<readonly string[]>([...initialTags]);

const reorderable = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch variant="outline" v-model="reorderable" size="sm" label="순서 바꾸기" />
    </template>
    <Example v-model:reorderable="reorderable" v-model:tags="tags" />
    <template #footer><output>{{ tags.length ? `태그 ${tags.length}개 (${tags.join(", ")})` : "등록한 태그 없음" }}</output></template>
  </PlaygroundExample>
</template>
