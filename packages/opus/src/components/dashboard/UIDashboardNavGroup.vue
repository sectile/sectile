<script setup lang="ts">
import { computed, useId } from "vue";
import { useDashboardSidebar } from "./dashboard-sidebar-context";

defineProps<{ label: string }>();

const labelId = useId();
const sidebar = useDashboardSidebar();
const collapsed = computed(() => sidebar?.collapsed.value ?? false);
</script>

<template>
  <div>
    <h2 :id="labelId" class="ui-dashboard-nav-group__label" :data-collapsed="collapsed || undefined">{{ label }}</h2>
    <ul :aria-labelledby="labelId" class="ui-dashboard-nav-group__items" role="list">
      <slot />
    </ul>
  </div>
</template>

<style scoped>
.ui-dashboard-nav-group__label {
  margin: 0 0 0.375rem;
  padding-inline: var(--ui-control-padding-inline);
  color: color-mix(in srgb, var(--ui-color-text) 72%, var(--ui-color-surface));
  font-size: var(--ui-font-size-metadata);
  font-weight: 600;
  overflow-wrap: anywhere;
}

@container ui-dashboard (inline-size > 42rem) {
  .ui-dashboard-nav-group__label[data-collapsed] {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    margin: 0;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}

.ui-dashboard-nav-group__items {
  display: grid;
  gap: var(--ui-space-2xs);
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
