<script setup lang="ts">
import { defineComponentHandlers, type ToastProviderSlotProps } from '@sectile/opus'
import { Archive, ArchiveRestore } from '@lucide/vue'
import { useTemplateRef, watch, type ComponentPublicInstance } from 'vue'

const archived = defineModel<boolean>('archived', { default: false })
const duration = 10000
const archiveButton = useTemplateRef<ComponentPublicInstance>('archiveButton')
let nextID = 0
let dismissArchiveNotice: (() => void) | undefined

function toggleArchive(toast: ToastProviderSlotProps['toast'], dismiss: ToastProviderSlotProps['dismiss']) {
  if (archived.value) {
    archived.value = false
    return
  }
  archived.value = true
  const id = `archive-${++nextID}`
  toast({ id, title: '문서를 보관했습니다', description: '11월 정산 검토', durationMs: duration })
  dismissArchiveNotice = () => dismiss(id)
}

// Restoring the document from anywhere closes the notice that offers to undo it.
watch(archived, (isArchived) => {
  if (isArchived) return
  dismissArchiveNotice?.()
  dismissArchiveNotice = undefined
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
  <UIToastProvider :hotkey="false" :max-visible="1" close-label="보관 알림 닫기" v-slot="{ toasts, toast, dismiss }">
    <div class="toast-document">
      <strong>11월 정산 검토</strong>
      <!-- The control stays in place and changes its action, so keyboard focus is kept after archiving. -->
      <UIButton
        ref="archiveButton"
        size="sm"
        variant="outline"
        :icon="archived ? ArchiveRestore : Archive"
        @click="toggleArchive(toast, dismiss)"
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
