<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const items = [
  { id: "view", parentID: null, label: "보기" },
  { id: "summary", parentID: "view", label: "요약 보기" },
  { id: "detail", parentID: "view", label: "자세히 보기" },
  { id: "document", parentID: null, label: "문서" },
  { id: "edit", parentID: "document", label: "문서 편집" },
];

const detail = ref(false);

const handlers = defineComponentHandlers("Menubar", {
  "invoke"({ value: id }) {
    if (id === "summary") detail.value = false;
    if (id === "detail") detail.value = true;
  },
});
</script>

<template>
  <section class="read-only-document" aria-label="읽기 전용 문서">
    <UIMenubar :items="items" :disabled-items="['edit']" label="읽기 전용 문서 메뉴" v-bind="handlers" />
    <p><strong>주간 회의록</strong> <UIBadge>읽기 전용</UIBadge></p>
    <p v-if="detail">디자인 검토를 마쳤고 다음 주 월요일에 배포합니다.</p>
  </section>
</template>

<style scoped>
.read-only-document { display: grid; gap: var(--ui-space-sm); inline-size: min(100%, 24rem); }
.read-only-document p { margin: 0; }
</style>
