<script setup lang="ts">
import { Button, Switch, defineComponentHandlers, providePreferences } from "@connextable/ui"

const { namespace, label } = defineProps<{ namespace: string; label: string }>()
const gridPreference = {
  key: "show-grid",
  defaultValue: () => true,
  validate: (value: unknown): value is boolean => typeof value === "boolean",
}

const preferences = providePreferences({ namespace })
const { value: showGrid, reset } = preferences.usePreference(gridPreference)
const resetHandlers = defineComponentHandlers("Button", { onClick: reset })
</script>

<template>
  <section class="grid-preference" :aria-label="label">
    <header class="grid-preference__header">
      <strong>{{ label }}</strong>
      <code>{{ namespace }}:{{ gridPreference.key }}</code>
    </header>
    <div class="grid-preference__stage" aria-hidden="true">
      <div class="grid-preference__sheet" :data-grid-visible="showGrid || undefined" />
    </div>
    <div class="grid-preference__controls">
      <Switch v-model="showGrid" size="sm" label="격자 표시" />
      <Button size="sm" variant="ghost" :aria-label="`${label} 설정 초기화`" v-bind="resetHandlers">초기화</Button>
    </div>
  </section>
</template>

<style scoped>
.grid-preference {
  min-inline-size: 0;
  overflow: clip;
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-surface);
}

.grid-preference__header,
.grid-preference__controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--ui-space-xs) var(--ui-space-sm);
  padding: var(--ui-space-xs) var(--ui-space-sm);
}

.grid-preference__header code {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}

.grid-preference__stage {
  display: grid;
  place-items: center;
  padding: var(--ui-space-md);
  border-block: var(--ui-frame-border-width) solid var(--ui-color-divider);
  background: var(--ui-color-surface-muted);
}

.grid-preference__sheet {
  position: relative;
  inline-size: min(100%, 10rem);
  aspect-ratio: 8 / 5;
  border: var(--ui-frame-border-width) solid var(--ui-color-border);
  background: var(--ui-color-surface);
  box-shadow: var(--ui-shadow-elevated);
}

.grid-preference__sheet[data-grid-visible] {
  background-image:
    linear-gradient(var(--ui-color-divider) 1px, transparent 1px),
    linear-gradient(90deg, var(--ui-color-divider) 1px, transparent 1px);
  background-size: 0.625rem 0.625rem;
}

.grid-preference__sheet::before {
  position: absolute;
  inset: 20% 28%;
  border: var(--ui-frame-border-width) solid var(--ui-color-accent);
  background: var(--ui-color-accent-soft);
  content: "";
}
</style>
