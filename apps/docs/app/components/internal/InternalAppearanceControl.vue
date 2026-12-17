<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { SlidersHorizontal } from '@lucide/vue'
import { defaultInternalAppearance, docsAppearanceOptions, docsHeaderButton, type InternalAppearance } from '~/data/docs-appearance'

const appearance = defineModel<InternalAppearance>({ required: true })
const appearanceGroups = ([
  { title: 'Dashboard', fields: [{ key: 'dashboard', label: '프레임' }] },
  { title: '전역 스타일', fields: [
    { key: 'theme', label: '테마' },
    { key: 'accent', label: '강조색' },
    { key: 'corners', label: '모서리' },
    { key: 'density', label: '밀도' },
  ] },
] as const).map(group => ({
  title: group.title,
  fields: group.fields.map(field => ({
    ...field,
    handlers: defineComponentHandlers('ToggleGroup', {
      'update:modelValue'([value]) {
        if (docsAppearanceOptions[field.key].some(option => option.value === value)) {
          appearance.value = { ...appearance.value, [field.key]: value }
        }
      },
    }),
  })),
}))
</script>

<template>
  <UIPopover side="bottom" align="end">
    <UIPopoverTrigger as-child>
      <UIIconButton v-bind="docsHeaderButton" layout="neutral-icon" :icon="SlidersHorizontal" label="문서 스타일" title="문서 스타일" />
    </UIPopoverTrigger>
    <UIPopoverPortal>
      <UIPopoverContent class="internal-appearance-panel opus-scrollbar">
        <header class="internal-appearance-panel__header">
          <UIPopoverTitle class="opus-control-text" data-opus-control-size="sm">문서 스타일</UIPopoverTitle>
          <UIButton size="sm" variant="ghost" @click="appearance = { ...defaultInternalAppearance }">초기화</UIButton>
        </header>
        <fieldset v-for="group in appearanceGroups" :key="group.title" class="internal-appearance-panel__group">
          <legend>{{ group.title }}</legend>
          <div v-for="field in group.fields" :key="field.key" class="internal-appearance-panel__field">
            <span class="opus-control-text" data-opus-control-size="sm">{{ field.label }}</span>
            <UIToggleGroup :label="field.label" :options="docsAppearanceOptions[field.key]"
              :model-value="[appearance[field.key]]" :multiple="false" :deselectable="false"
              v-bind="field.handlers" />
          </div>
        </fieldset>
      </UIPopoverContent>
    </UIPopoverPortal>
  </UIPopover>
</template>

<style scoped>
.internal-appearance-panel {
  inline-size: min(22rem, calc(100vi - 2rem));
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

.internal-appearance-panel__group {
  min-inline-size: 0;
  margin: var(--opus-space-md) 0 0;
  padding: 0;
  border: 0;
  font-size: var(--opus-font-size-body-sm);
}

.internal-appearance-panel__group + .internal-appearance-panel__group { border-block-start: 1px solid var(--opus-color-divider); }
.internal-appearance-panel__group legend { padding-inline: 0 var(--opus-space-xs); color: var(--opus-color-text-muted); }

.internal-appearance-panel__field {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-2xs) var(--opus-space-sm);
  margin-block-start: var(--opus-space-sm);
}
</style>
