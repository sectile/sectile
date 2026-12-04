<script setup lang="ts">
import { Folder } from "@lucide/vue"
import { defineComponentHandlers, usePreference } from "@connextable/ui";
import { useId } from "vue"

const sidebarPreference = {
  key: "sidebar-collapsed",
  defaultValue: () => false,
  validate: (value: unknown): value is boolean => typeof value === "boolean",
}

const { value: sidebarCollapsed, reset } = usePreference(sidebarPreference)
const resetHandlers = defineComponentHandlers("Button", { click: reset })
const projectsId = useId()
</script>

<template>
  <div class="project-preference">
    <UIDashboard v-model:sidebar-collapsed="sidebarCollapsed" collapsible-sidebar>
      <template #sidebar>
        <UIDashboardSidebar label="프로젝트 탐색">
          <UIDashboardNavGroup>
            <UIDashboardNavItem label="프로젝트" :icon="Folder" :href="`#${projectsId}`" current="page" />
          </UIDashboardNavGroup>
        </UIDashboardSidebar>
      </template>

      <UIDashboardPanel as="section" :id="projectsId" aria-label="프로젝트">
        <template #header>
          <UIDashboardNavbar>
            <strong>프로젝트</strong>
            <template #trailing>
              <UIButton size="sm" variant="ghost" v-bind="resetHandlers">사이드바 초기화</UIButton>
            </template>
          </UIDashboardNavbar>
        </template>
        <ul class="project-preference__list">
          <li>브랜드 가이드</li>
          <li>포스터 시안</li>
        </ul>
      </UIDashboardPanel>
    </UIDashboard>
  </div>
</template>

<style scoped>
.project-preference {
  --ui-dashboard-height: 14rem;
  --ui-dashboard-sidebar-width: 11rem;

  inline-size: 100%;
  min-inline-size: 0;
  overflow: clip;
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-sm);
  box-shadow: var(--ui-shadow-elevated);
}

.project-preference__list {
  display: grid;
  gap: var(--ui-space-md);
  margin: 0;
  padding: var(--ui-space-md) var(--ui-space-xl);
  list-style: none;
}
</style>
