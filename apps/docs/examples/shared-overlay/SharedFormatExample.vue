<script setup lang="ts">
import { useSharedOverlay } from '@sectile/opus'
import { useId } from 'vue'

const formats = [
  { name: '인쇄용 PDF', detail: 'A4 문서, 재단 여백 3 mm' },
  { name: '화면용 PNG', detail: '가로 1200 px, 투명 배경' },
] as const
type Format = (typeof formats)[number]

const panelId = useId()
const { active, anchor, open, activate, close } = useSharedOverlay<Format>()

function showDetails(format: Format, event: MouseEvent) {
  if (event.currentTarget instanceof HTMLElement) activate(format, event.currentTarget)
}

function closeDetails() {
  close()
  anchor.value?.focus({ preventScroll: true })
}
</script>

<template>
  <div class="format-example">
    <div class="format-example__buttons">
      <UIButton v-for="format in formats" :key="format.name" size="sm" :aria-controls="panelId"
        :variant="open && active?.value === format ? 'soft' : 'outline'"
        :aria-expanded="open && active?.value === format" @click="showDetails(format, $event)">
        {{ format.name }}
      </UIButton>
    </div>
    <section v-show="open" :id="panelId" class="format-example__panel" :aria-label="active?.value.name">
      <div v-if="active" class="format-example__details">
        <strong>{{ active.value.name }}</strong>
        <span>{{ active.value.detail }}</span>
        <UIButton variant="ghost" size="sm" @click="closeDetails">형식 정보 닫기</UIButton>
      </div>
    </section>
  </div>
</template>

<style scoped>
.format-example {
  display: grid;
  gap: var(--opus-space-sm);
  inline-size: min(100%, 25rem);
}

.format-example__buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs);
}

.format-example__panel {
  padding: var(--opus-space-md);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface);
}

.format-example__details {
  display: grid;
  justify-items: start;
  gap: var(--opus-space-xs);
}
</style>
