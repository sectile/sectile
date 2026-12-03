<script setup lang="ts">
import { computed, ref } from "vue";

const query = ref("");
const open = ref(false);
const environments = [
  { id: "production", label: "운영" },
  { id: "stage", label: "검증" },
  { id: "development", label: "개발" },
];
const matches = (label: string, query: string) => label.toLowerCase().includes(query.trim().toLowerCase());

const editorValue = computed({
  get: () => query.value,
  set(value: string) {
    query.value = value;
    open.value = true;
  },
});
</script>

<template>
  <UICombobox
    v-model:input-value="query"
    v-model:open="open"
    :items="environments"
    :matches="matches"
    label="실행 환경"
    empty-label="일치하는 환경이 없습니다"
  >
    <template #editor="{ size }">
      <UIInput v-model="editorValue" :size="size" placeholder="이름으로 검색" />
    </template>
  </UICombobox>
</template>
