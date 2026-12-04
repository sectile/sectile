<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/tree-reorder-nested-cancel.vue";

const nodes = ref<readonly { id: string; parentID: string | null }[]>([
  { id: "디자인", parentID: null },
  { id: "공통 스타일", parentID: "디자인" },
  { id: "색상", parentID: "공통 스타일" },
  { id: "아이콘", parentID: "디자인" },
]);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:nodes="nodes" />
    <template #footer>
      <output>색상의 현재 폴더 {{ nodes.find(node => node.id === '색상')?.parentID ?? "최상위" }}</output>
    </template>
  </PlaygroundExample>
</template>
