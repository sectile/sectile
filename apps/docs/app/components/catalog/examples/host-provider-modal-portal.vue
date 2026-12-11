<script setup lang="ts">
import { useTemplateRef } from 'vue'

const dialog = useTemplateRef<HTMLDialogElement>('dialog')
</script>

<template>
  <div>
    <UIButton variant="outline" @click="dialog?.showModal()">모달 열기</UIButton>
    <dialog ref="dialog" class="host-dialog" aria-label="기존 HTML 모달">
      <UIHostProvider v-if="dialog" :portal-target="dialog">
        <div class="host-dialog__actions">
          <UIPopover title="모달 안의 팝오버" trigger-label="팝오버 열기">
            <template #body>
              <WireframePlaceholder block size="sm" />
            </template>
            <template #actions="{ close }">
              <UIButton size="sm" @click="close()">팝오버 닫기</UIButton>
            </template>
          </UIPopover>
          <UIButton variant="outline" @click="dialog?.close()">모달 닫기</UIButton>
        </div>
      </UIHostProvider>
    </dialog>
  </div>
</template>

<style scoped>
.host-dialog {
  max-inline-size: calc(100% - 2rem);
  padding: var(--opus-space-md);
  overflow: visible;
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-panel-radius);
  background: var(--opus-color-surface);
  color: var(--opus-color-text);
  box-shadow: var(--opus-shadow-elevated);
}

.host-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
}
</style>
