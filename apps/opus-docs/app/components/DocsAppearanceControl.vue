<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { SlidersHorizontal } from "@lucide/vue";
import { defaultDocsAppearance, docsAppearanceOptions, docsHeaderButton, type DocsAppearance } from "~/data/docs-appearance";

const appearance = defineModel<DocsAppearance>({ required: true });
const appearanceGroups = ([
  { title: "Dashboard", fields: [{ key: "dashboard", label: "프레임" }, { key: "sidebar", label: "사이드바 폭" }] },
  { title: "전역 스타일", fields: [
    { key: "theme", label: "테마" },
    { key: "accent", label: "강조색" },
    { key: "corners", label: "모서리" },
    { key: "density", label: "밀도" },
  ] },
] as const).map(group => ({
  title: group.title,
  fields: group.fields.map(field => ({
    ...field,
    handlers: defineComponentHandlers("ToggleGroup", {
      "update:modelValue"([value]) {
        if (docsAppearanceOptions[field.key].some(option => option.value === value)) {
          appearance.value = { ...appearance.value, [field.key]: value };
        }
      },
    }),
  })),
}));
</script>

<template>
  <UIPopover side="bottom" align="end">
    <UIPopoverTrigger as-child>
      <UIButton v-bind="docsHeaderButton" layout="neutral-icon" :icon="SlidersHorizontal" label="문서 스타일" title="문서 스타일" />
    </UIPopoverTrigger>
    <UIPopoverPortal>
      <UIPopoverContent class="docs-appearance-panel ui-scrollbar">
        <header class="docs-appearance-panel__header">
          <UIPopoverTitle class="ui-control-text" data-ui-control-size="sm">문서 스타일</UIPopoverTitle>
          <UIButton size="sm" variant="ghost" @click="appearance = { ...defaultDocsAppearance }">초기화</UIButton>
        </header>
        <fieldset v-for="group in appearanceGroups" :key="group.title" class="docs-appearance-panel__group">
          <legend>{{ group.title }}</legend>
          <div v-for="field in group.fields" :key="field.key" class="docs-appearance-panel__field">
            <span class="ui-control-text" data-ui-control-size="sm">{{ field.label }}</span>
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
.docs-appearance-panel {
  inline-size: min(22rem, calc(100vi - 2rem));
  max-block-size: min(36rem, 75dvh, var(--sectile-position-available-height, 75dvh));
  padding: var(--ui-space-lg);
  overscroll-behavior: contain;
}

.docs-appearance-panel__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-xs);
}

.docs-appearance-panel__group {
  min-inline-size: 0;
  margin: var(--ui-space-md) 0 0;
  padding: 0;
  border: 0;
  font-size: var(--ui-font-size-body-sm);
}

.docs-appearance-panel__group + .docs-appearance-panel__group { border-block-start: 1px solid var(--ui-color-divider); }
.docs-appearance-panel__group legend { padding-inline: 0 var(--ui-space-xs); color: var(--ui-color-text-muted); }

.docs-appearance-panel__field {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-2xs) var(--ui-space-sm);
  margin-block-start: var(--ui-space-sm);
}
</style>
