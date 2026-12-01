<script setup lang="ts">
import { Folder } from "@lucide/vue"
import { Button, Dashboard, DashboardNavbar, DashboardNavGroup, DashboardNavItem, DashboardPanel, DashboardSidebar, defineComponentHandlers, usePreference } from "@connextable/ui"
import { useId } from "vue"

const sidebarPreference = {
  key: "sidebar-collapsed",
  defaultValue: () => false,
  validate: (value: unknown): value is boolean => typeof value === "boolean",
}

const { value: sidebarCollapsed, reset } = usePreference(sidebarPreference)
const resetHandlers = defineComponentHandlers("Button", { onClick: reset })
const projectsId = useId()
</script>

<template>
  <div class="project-preference">
    <Dashboard v-model:sidebar-collapsed="sidebarCollapsed" collapsible-sidebar>
      <template #sidebar>
        <DashboardSidebar label="프로젝트 탐색">
          <DashboardNavGroup>
            <DashboardNavItem label="프로젝트" :icon="Folder" :href="`#${projectsId}`" current="page" />
          </DashboardNavGroup>
        </DashboardSidebar>
      </template>

      <DashboardPanel as="section" :id="projectsId" aria-label="프로젝트">
        <template #header>
          <DashboardNavbar>
            <strong>프로젝트</strong>
            <template #trailing>
              <Button size="sm" variant="ghost" v-bind="resetHandlers">사이드바 초기화</Button>
            </template>
          </DashboardNavbar>
        </template>
        <ul class="project-preference__list">
          <li>브랜드 가이드</li>
          <li>포스터 시안</li>
        </ul>
      </DashboardPanel>
    </Dashboard>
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
