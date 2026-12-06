<script setup lang="ts">
import { computed, useId } from "vue";
import { useDashboardSidebar } from "./dashboard-sidebar-context";

defineProps<{ label?: string }>();

const labelId = useId();
const sidebar = useDashboardSidebar();
const collapsed = computed(() => sidebar?.collapsed.value ?? false);
</script>

<template>
  <div>
    <div v-if="label" class="ui-dashboard-nav-group__heading" :data-collapsed="collapsed || undefined">
      <div class="ui-dashboard-nav-group__clip">
        <h2 :id="labelId" class="ui-dashboard-nav-group__label">{{ label }}</h2>
      </div>
    </div>
    <ul :aria-labelledby="label ? labelId : undefined" class="ui-dashboard-nav-group__items" role="list">
      <slot />
    </ul>
  </div>
</template>

<style scoped>
.ui-dashboard-nav-group__label {
  margin: 0 0 0.375rem;
  padding-inline: var(--ui-control-padding-inline);
  color: var(--ui-color-accent);
  font-size: var(--ui-font-size-body-sm);
  font-weight: 650;
  overflow-wrap: anywhere;
}

@container ui-dashboard (inline-size > 42rem) {
  .ui-dashboard-nav-group__heading {
    display: grid;
    grid-template-rows: 1fr;
    transition: grid-template-rows var(--ui-motion-standard) var(--ui-ease-out),
      opacity var(--ui-motion-fast) var(--ui-ease-out);
  }

  .ui-dashboard-nav-group__clip {
    min-block-size: 0;
    overflow: hidden;
  }

  .ui-dashboard-nav-group__heading[data-collapsed] {
    grid-template-rows: 0fr;
    opacity: 0;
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
