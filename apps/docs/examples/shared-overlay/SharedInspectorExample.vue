<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import type { OverlayMotionSurface } from '@sectile/opus'
import { Frame, Type, X } from '@lucide/vue'
import { computed, nextTick, ref, shallowRef, useId, useTemplateRef } from 'vue'

const targets = [
  {
    label: '캔버스', side: 'start', width: 'min(14rem, 70%)', icon: Frame,
    properties: [
      { label: '크기', value: '1080 × 1350 px' },
      { label: '배경', value: '아이보리' },
    ],
  },
  {
    label: '제목 레이어', side: 'end', width: 'min(19rem, 90%)', icon: Type,
    properties: [
      { label: '글꼴', value: 'Pretendard Bold' },
      { label: '글자 크기', value: '72 px' },
      { label: '자간', value: '-1.5 px' },
      { label: '정렬', value: '가운데' },
    ],
  },
] as const

const open = ref(false)
// The last target stays while the panel closes.
const active = shallowRef<(typeof targets)[number]>()
const opener = shallowRef<HTMLElement>()
const panel = useTemplateRef<InstanceType<typeof OverlayMotionSurface>>('panel')
const panelID = useId()
const titleID = useId()

const style = computed(() => {
  const target = active.value
  if (!target) return
  const inset = target.side === 'start' ? 'insetInlineStart' : 'insetInlineEnd'
  return { [inset]: 0, inlineSize: target.width }
})

const triggers = targets.map(target => ({
  target,
  handlers: defineComponentHandlers('Button', {
    async click(event) {
      if (!(event.currentTarget instanceof HTMLElement)) return
      opener.value = event.currentTarget
      active.value = target
      open.value = true
      // A click from the keyboard moves focus into the panel once it is shown.
      if (event.detail !== 0) return
      await nextTick()
      panel.value?.element?.focus({ preventScroll: true })
    },
  }),
}))

function closePanel() {
  open.value = false
  opener.value?.focus({ preventScroll: true })
}

function dismiss(event: KeyboardEvent) {
  if (!open.value) return
  event.stopPropagation()
  closePanel()
}

const closeHandlers = defineComponentHandlers('Button', { click: closePanel })
</script>

<template>
  <div class="inspector" @keydown.esc="dismiss">
    <div class="inspector__tools">
      <UIButton v-for="{ target, handlers } in triggers" :key="target.label" v-bind="handlers" :icon="target.icon" size="sm"
        :variant="open && active === target ? 'soft' : 'outline'" :aria-expanded="open && active === target"
        :aria-controls="panelID">
        {{ target.label }}
      </UIButton>
    </div>
    <div class="inspector__stage">
      <div class="inspector__artboard" aria-hidden="true"><strong>봄 디자인 강연</strong></div>
      <UIOverlayMotionSurface v-show="open" :id="panelID" ref="panel" :open="open" track-anchor tabindex="-1"
        role="region" :aria-labelledby="titleID" class="inspector__positioner" :style="style">
        <div v-if="active" class="inspector__panel">
          <div class="inspector__heading">
            <strong :id="titleID">{{ active.label }}</strong>
            <UIButton v-bind="closeHandlers" :icon="X" label="속성 패널 닫기" variant="ghost" size="sm" />
          </div>
          <dl class="inspector__properties">
            <div v-for="property in active.properties" :key="property.label">
              <dt>{{ property.label }}</dt>
              <dd>{{ property.value }}</dd>
            </div>
          </dl>
        </div>
      </UIOverlayMotionSurface>
    </div>
  </div>
</template>

<style scoped>
.inspector {
  display: grid;
  gap: var(--opus-space-sm);
  inline-size: min(100%, 36rem);
}

.inspector__tools {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--opus-space-xs);
}

.inspector__stage {
  position: relative;
  display: grid;
  place-items: center;
  min-block-size: 13rem;
  padding: var(--opus-space-md);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface-muted);
}

.inspector__artboard {
  display: grid;
  place-items: center;
  inline-size: min(100%, 11rem);
  aspect-ratio: 4 / 5;
  padding: var(--opus-space-md);
  color: var(--opus-color-accent-ink);
  background: var(--opus-color-accent-soft);
  text-align: center;
}

.inspector__positioner {
  position: absolute;
  inset-block-start: 0;
}

.inspector__panel {
  box-sizing: border-box;
  block-size: 100%;
  min-block-size: 0;
  padding: var(--opus-space-sm) var(--opus-space-md);
  overflow: auto;
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface);
  box-shadow: var(--opus-shadow-elevated);
}

.inspector__heading,
.inspector__properties > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm);
}

.inspector__properties {
  display: grid;
  gap: var(--opus-space-2xs);
  margin: var(--opus-space-xs) 0;
  font-size: var(--opus-font-size-body-sm);
  overflow-wrap: anywhere;

  dt { color: var(--opus-color-text-muted); }
  dd { margin: 0; text-align: end; }
}
</style>
