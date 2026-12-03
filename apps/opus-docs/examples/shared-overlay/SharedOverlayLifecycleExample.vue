<script setup lang="ts">
import { Button, useSharedOverlay } from "@connextable/ui"
import { ref, useId, useTemplateRef } from "vue"

const openModel = ref(false)
const visible = ref(true)
const panelId = useId()
const panel = useTemplateRef<HTMLElement>("panel")
const { active, anchor, open, activate, close, reset, focusPanel } = useSharedOverlay<string>({ open: openModel })

function openNote(event: MouseEvent) {
  const trigger = event.currentTarget
  if (!(trigger instanceof HTMLElement) || !activate("검토 메모", trigger)) return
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
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="lifecycle-example" @keydown.esc="dismiss">
      <div class="lifecycle-example__buttons">
        <Button v-if="visible" size="sm" variant="outline" :aria-expanded="open" :aria-controls="panelId" @click="openNote">
          검토 메모 열기
        </Button>
        <Button size="sm" variant="outline" :disabled="!openModel" @click="closeFromParent">상위에서 닫기</Button>
        <Button size="sm" variant="ghost" @click="toggleNote">{{ visible ? "메모 제거" : "메모 복원" }}</Button>
      </div>
      <section v-show="open" :id="panelId" ref="panel" class="lifecycle-example__panel" tabindex="-1" aria-label="검토 메모">
        <div class="ui-field">
          <strong>검토 메모</strong>
          <span>다음 검토에서 인쇄 여백을 확인합니다.</span>
          <Button size="sm" variant="ghost" @click="closePanel">메모 패널 닫기</Button>
        </div>
      </section>
    </div>
    <template #footer>
      <output>패널 {{ open ? "열림" : "닫힘" }}, 마지막 대상 {{ active?.value ?? "없음" }}</output>
    </template>
  </PlaygroundExample>
</template>

<style scoped>
.lifecycle-example {
  display: grid;
  gap: var(--ui-space-sm);
  inline-size: min(100%, 26rem);
}

.lifecycle-example__buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-xs);
}

.lifecycle-example__panel {
  padding: var(--ui-space-md);
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}

.lifecycle-example__panel:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: var(--ui-focus-ring-offset);
}
</style>
