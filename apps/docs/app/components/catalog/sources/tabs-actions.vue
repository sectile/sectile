<script setup lang="ts">
import { ref } from 'vue'

const tab = ref('docs')
const documents = [
  { value: 'docs', label: '문서' },
  { value: 'drafts', label: '초안' },
  { value: 'archive', label: '보관함' },
]
</script>

<template>
  <UITabs v-model="tab" :items="documents" label="문서 상태">
    <template #start>
      <UIButton size="sm" variant="ghost">전체 보기</UIButton>
    </template>
    <template #end>
      <UIButton size="sm" variant="outline">공유</UIButton>
      <UIButton size="sm">새 문서</UIButton>
    </template>
    <template #panel>
      <!-- Place the selected status's document list here. -->
      <WireframePlaceholder block size="lg" />
    </template>
  </UITabs>
</template>
