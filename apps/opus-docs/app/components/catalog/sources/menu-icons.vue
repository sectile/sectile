<script setup lang="ts">
import { ALargeSmall, CaseUpper, RotateCcw } from "@lucide/vue";

const commands = [
  { id: "uppercase", parentID: null, label: "대문자로 바꾸기", icon: CaseUpper },
  { id: "lowercase", parentID: null, label: "소문자로 바꾸기", icon: ALargeSmall },
  { id: "reset", parentID: null, label: "원래 제목으로 되돌리기", icon: RotateCcw },
];
</script>

<template>
  <UIMenu :items="commands" label="문서 제목 명령" />
</template>
