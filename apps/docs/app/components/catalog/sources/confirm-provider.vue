<script lang="ts">
export const drafts = [
  { id: 'jeju-course', title: '봄맞이 제주 동쪽 여행 코스' },
  { id: 'home-workout', title: '초보자를 위한 20분 홈트레이닝' },
  { id: 'camping-checklist', title: '겨울 캠핑 장비 점검표' },
]
</script>

<script setup lang="ts">
import { createConfirmAction } from '@sectile/opus'
import { computed } from 'vue'

type Draft = typeof drafts[number]

const removedIDs = defineModel<readonly string[]>('removedIDs', { default: () => [] })

const rows = computed(() => drafts.filter(draft => !removedIDs.value.includes(draft.id)))

const remove = createConfirmAction<{ row: Draft; event: MouseEvent }>({
  createRequest: ({ row, event }) => ({
    title: '임시 저장 글을 삭제할까요?',
    description: `"${row.title}" 글이 임시 저장 목록에서 사라집니다.`,
    trigger: event.currentTarget instanceof HTMLElement ? event.currentTarget : null,
  }),
  execute({ row }) {
    removedIDs.value = [...removedIDs.value, row.id]
  },
})
</script>

<template>
  <UIConfirmProvider>
    <template #default="{ confirm }">
      <ul v-if="rows.length" class="draft-list" aria-label="임시 저장 글">
        <li v-for="row in rows" :key="row.id" class="draft-list__row">
          <span>{{ row.title }}</span>
          <UIButton size="sm" variant="outline" :label="`${row.title} 삭제`" @click="remove(confirm, { row, event: $event })">삭제</UIButton>
        </li>
      </ul>
      <p v-else>임시 저장한 글이 없습니다.</p>
    </template>
    <template #dialog="{ open, request, accept, cancel }">
      <UIAlertDialog :open="open" :title="request.title" :description="request.description"
        :restore-focus-target="request.trigger" @update:open="!$event && cancel()">
        <template #actions>
          <UIButton variant="outline" @click="cancel()">취소</UIButton>
          <UIButton @click="accept()">삭제 확정</UIButton>
        </template>
      </UIAlertDialog>
    </template>
  </UIConfirmProvider>
</template>

<style scoped>
.draft-list {
  display: grid;
  grid-template-columns: minmax(0, max-content) auto;
  align-items: center;
  gap: var(--opus-space-sm) var(--opus-space-md);
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Each row joins the list's columns, so the delete buttons line up after the longest title. */
.draft-list__row {
  display: grid;
  grid-template-columns: subgrid;
  grid-column: 1 / -1;
  align-items: center;
}
</style>
