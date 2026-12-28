<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { Archive, ArchiveRestore } from '@lucide/vue'
import { shallowRef, useTemplateRef, watch } from 'vue'

const archived = defineModel<boolean>('archived', { default: false })
const archiveButton = useTemplateRef('archiveButton')
const notices = shallowRef<{ id: string; title: string; description: string; durationMs: number }[]>([])
let nextID = 0

// Archiving shows the notice that offers to undo it. Restoring the document from anywhere closes that notice.
watch(archived, (isArchived) => {
  notices.value = isArchived
    ? [{ id: `archive-${++nextID}`, title: '문서를 보관했습니다', description: '11월 정산 검토', durationMs: 10000 }]
    : []
})

const undoArchiveHandlers = defineComponentHandlers('Button', {
  click() {
    archived.value = false
    // The notice closes, so focus returns to the document's own control.
    archiveButton.value?.$el.focus()
  },
})
</script>

<template>
  <UIToastProvider v-model:toasts="notices" :hotkey="false" :max-visible="1" close-label="보관 알림 닫기" v-slot="{ toasts }">
    <div class="toast-document">
      <strong>11월 정산 검토</strong>
      <!-- The control stays in place and changes its action, so keyboard focus is kept after archiving. -->
      <UIButton
        ref="archiveButton"
        size="sm"
        variant="outline"
        :icon="archived ? ArchiveRestore : Archive"
        @click="archived = !archived"
      >
        {{ archived ? '보관 취소' : '보관하기' }}
      </UIButton>
    </div>
    <UIToastViewport label="문서 보관 알림">
      <UIToast v-for="item in toasts" :key="item.id" :value="item.id">
        <div class="toast-action">
          <UIToastTitle />
          <UIToastDescription />
          <UIButton class="toast-action__undo" size="sm" variant="outline" v-bind="undoArchiveHandlers">실행 취소</UIButton>
        </div>
        <UIToastClose class="toast-action__close">닫기</UIToastClose>
      </UIToast>
    </UIToastViewport>
  </UIToastProvider>
</template>

<style scoped>
.toast-document {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--opus-space-sm);
}

.toast-action {
  display: grid;
  justify-items: start;
  gap: var(--opus-space-xs);
}

.toast-action__undo {
  margin-block-start: var(--opus-space-xs);
}

.toast-action__close { align-self: start; }
</style>
