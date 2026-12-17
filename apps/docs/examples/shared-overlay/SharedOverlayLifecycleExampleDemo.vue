<script setup lang="ts">
import { useSharedOverlay } from '@sectile/opus'
import { ref, useId, useTemplateRef, watch } from 'vue'

const openModel = defineModel<boolean>('open', { default: false })

const target = defineModel<string>('target')

const { active, anchor, open, activate, close, reset, focusPanel } = useSharedOverlay<string>({ open: openModel })

watch(active, selection => { target.value = selection?.value })

const visible = ref(true)

const panelId = useId()

const panel = useTemplateRef<HTMLElement>('panel')

function openNote(event: MouseEvent) {
  const trigger = event.currentTarget
  if (!(trigger instanceof HTMLElement) || !activate('검토 메모', trigger)) return
  if (event.detail === 0) focusPanel(() => panel.value)
}

function closePanel() {
  close()
  anchor.value?.focus({ preventScroll: true })
}

function dismiss(event: KeyboardEvent) {
  if (!open.value) return
  event.stopPropagation()
  closePanel()
}

function closeFromParent() {
  openModel.value = false
  anchor.value?.focus({ preventScroll: true })
}

function toggleNote() {
  if (visible.value) reset()
  visible.value = !visible.value
}
</script>

<template>
  <div class="lifecycle-example" @keydown.esc="dismiss">
    <div class="lifecycle-example__buttons">
      <UIButton v-if="visible" size="sm" variant="outline" :aria-expanded="open" :aria-controls="panelId" @click="openNote">
        검토 메모 열기
      </UIButton>
      <UIButton size="sm" variant="outline" :disabled="!openModel" @click="closeFromParent">상위에서 닫기</UIButton>
      <UIButton size="sm" variant="ghost" @click="toggleNote">{{ visible ? "메모 제거" : "메모 복원" }}</UIButton>
    </div>
    <section v-show="open" :id="panelId" ref="panel" class="lifecycle-example__panel" tabindex="-1" aria-label="검토 메모">
      <div class="lifecycle-example__details">
        <strong>검토 메모</strong>
        <WireframePlaceholder block size="sm" />
        <UIButton size="sm" variant="ghost" @click="closePanel">메모 패널 닫기</UIButton>
      </div>
    </section>
  </div>
</template>

<style scoped>
.lifecycle-example {
  display: grid;
  gap: var(--opus-space-sm);
  inline-size: min(100%, 26rem);
}

.lifecycle-example__buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs);
}

.lifecycle-example__panel {
  padding: var(--opus-space-md);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface);
}

.lifecycle-example__details {
  display: grid;
  justify-items: start;
  gap: var(--opus-space-xs);
}

.lifecycle-example__panel:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}
</style>
