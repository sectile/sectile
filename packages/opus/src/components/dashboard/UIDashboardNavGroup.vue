<script setup lang="ts">
import { computed, useId } from 'vue'
import { useDashboardSidebar } from './dashboard-sidebar.context'

defineProps<{ label?: string }>()

const labelID = useId()
const sidebar = useDashboardSidebar()
const collapsed = computed(() => sidebar?.collapsed.value ?? false)
</script>

<template>
  <div>
    <div v-if="label" class="opus-dashboard-nav-group__heading" :data-collapsed="collapsed || undefined">
      <div class="opus-dashboard-nav-group__clip">
        <h2 :id="labelID" class="opus-dashboard-nav-group__label">{{ label }}</h2>
      </div>
    </div>
    <ul :aria-labelledby="label ? labelID : undefined" class="opus-dashboard-nav-group__items" role="list">
      <slot />
    </ul>
  </div>
</template>

<style scoped>
.opus-dashboard-nav-group__label {
  margin: 0 0 0.375rem;
  padding-inline: var(--opus-control-padding-inline);
  color: var(--opus-color-accent-ink);
  font-size: var(--opus-font-size-body-sm);
  font-weight: var(--opus-font-weight-bold);
  overflow-wrap: anywhere;
}

@container opus-dashboard (inline-size > 42rem) {
  .opus-dashboard-nav-group__heading {
    display: grid;
    grid-template-rows: 1fr;
    transition: grid-template-rows var(--opus-motion-standard) var(--opus-ease-out),
      opacity var(--opus-motion-fast) var(--opus-ease-out);
  }

  .opus-dashboard-nav-group__clip {
    min-block-size: 0;
    overflow: hidden;
  }

  .opus-dashboard-nav-group__heading[data-collapsed],
  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-nav-group__heading {
    grid-template-rows: 0fr;
    opacity: 0;
  }
}

.opus-dashboard-nav-group__items {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-2xs);
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
