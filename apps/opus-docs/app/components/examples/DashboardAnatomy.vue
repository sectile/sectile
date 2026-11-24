<script setup lang="ts">
import PlaygroundAnatomy from "~/components/PlaygroundAnatomy.vue";
import { dashboardParts } from "~/data/dashboard-parts";
import WireframePlaceholder from "./WireframePlaceholder.vue";

const part = defineModel<string>({ required: true });
</script>

<template>
  <PlaygroundAnatomy v-model="part" label="대시보드 구성 영역" :parts="dashboardParts">
    <div class="dashboard-diagram">
      <div class="dashboard-diagram__sidebar" data-ui-anatomy-part="UIDashboardSidebar">
        <WireframePlaceholder class="dashboard-diagram__title" />
        <div class="dashboard-diagram__nav" data-ui-anatomy-part="UIDashboardNavGroup">
          <div v-for="index in 2" :key="index" class="dashboard-diagram__nav-item" data-ui-anatomy-part="UIDashboardNavItem">
            <WireframePlaceholder class="dashboard-diagram__short" />
          </div>
        </div>
      </div>
      <div class="dashboard-diagram__panel" data-ui-anatomy-part="UIDashboardPanel">
        <div class="dashboard-diagram__bar" data-ui-anatomy-part="UIDashboardNavbar">
          <WireframePlaceholder class="dashboard-diagram__title" />
          <WireframePlaceholder class="dashboard-diagram__short" />
        </div>
        <div class="dashboard-diagram__bar dashboard-diagram__toolbar" data-ui-anatomy-part="UIDashboardToolbar">
          <WireframePlaceholder class="dashboard-diagram__short" />
          <WireframePlaceholder class="dashboard-diagram__short" />
        </div>
        <div class="dashboard-diagram__body">
          <WireframePlaceholder v-for="index in 3" :key="index" block />
        </div>
      </div>
    </div>
  </PlaygroundAnatomy>
</template>

<style scoped>
.dashboard-diagram {
  display: grid;
  grid-template-columns: minmax(5.5rem, 28%) minmax(0, 1fr);
  min-block-size: 14rem;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-control-radius);
  background: var(--ui-color-surface);
}

.dashboard-diagram__sidebar {
  display: grid;
  align-content: start;
  gap: 0.625rem;
  padding: var(--ui-space-md) clamp(0.375rem, 2vw, 0.875rem);
  border-inline-end: 1px solid var(--ui-color-divider);
}

.dashboard-diagram__nav {
  display: grid;
  gap: var(--ui-space-2xs);
  padding: 0.375rem;
  border-radius: var(--ui-control-radius);
  background: var(--ui-color-surface-muted);
}

.dashboard-diagram__title { --wireframe-inline-size: 5rem; --wireframe-line-height: 0.625rem; }
.dashboard-diagram__short { --wireframe-inline-size: 2.75rem; }

.dashboard-diagram__nav-item {
  padding: var(--ui-space-xs) 0.375rem;
}

.dashboard-diagram__panel {
  display: grid;
  grid-template-rows: auto auto 1fr;
}

.dashboard-diagram__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-xs) var(--ui-space-sm);
  padding: var(--ui-space-md);
  border-block-end: 1px solid var(--ui-color-divider);
}

.dashboard-diagram__toolbar {
  background: var(--ui-color-surface-muted);
}

.dashboard-diagram__body {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 3rem), 1fr));
  align-content: start;
  gap: var(--ui-space-sm);
  padding: var(--ui-space-lg) var(--ui-space-md);
}
</style>
