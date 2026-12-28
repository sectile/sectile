<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { SlidersHorizontal } from '@lucide/vue'
import { defaultInternalAppearance, docsAppearanceOptions, docsHeaderButton, type InternalAppearance } from '~/data/docs-appearance'

const appearance = defineModel<InternalAppearance>({ required: true })
const fields = ([
  { key: 'theme', label: '테마' },
  { key: 'density', label: '밀도' },
  { key: 'accent', label: '강조색' },
  { key: 'corners', label: '모서리' },
  { key: 'dashboard', label: '화면 틀' },
] as const).map(field => ({
  ...field,
  handlers: defineComponentHandlers('RadioGroup', {
    'update:modelValue'(value) {
      if (docsAppearanceOptions[field.key].some(option => option.value === value)) {
        appearance.value = { ...appearance.value, [field.key]: value }
      }
    },
  }),
}))
</script>

<template>
  <UIPopover side="bottom" align="end" sheet>
    <UIPopoverTrigger as-child>
      <UIIconButton v-bind="docsHeaderButton" layout="neutral-icon" :icon="SlidersHorizontal" label="문서 스타일" title="문서 스타일" />
    </UIPopoverTrigger>
    <UIPopoverPortal>
      <!-- Wide enough for the longest row at every density, so that all rows have one arrangement. -->
      <UIPopoverContent class="internal-appearance-panel opus-scrollbar" panel-width="24rem">
        <header class="internal-appearance-panel__header">
          <UIPopoverTitle>문서 스타일</UIPopoverTitle>
          <UIButton size="sm" variant="ghost" @click="appearance = { ...defaultInternalAppearance }">초기화</UIButton>
        </header>
        <div class="internal-appearance-panel__fields">
          <UIFormField v-for="field in fields" :key="field.key" :label="field.label" layout="row">
            <UIRadioGroup variant="segmented" size="sm" :options="docsAppearanceOptions[field.key]"
              :model-value="appearance[field.key]" v-bind="field.handlers" />
          </UIFormField>
        </div>
      </UIPopoverContent>
    </UIPopoverPortal>
  </UIPopover>
</template>

<style scoped>
.internal-appearance-panel {
  max-block-size: min(36rem, 75dvh, var(--sectile-position-available-height, 75dvh));
  overscroll-behavior: contain;
}

.internal-appearance-panel__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-xs);
}

.internal-appearance-panel__fields { margin-block-start: var(--opus-space-md); }
</style>
