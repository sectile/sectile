<script setup lang="ts">
import { Button, Dashboard, DashboardNavGroup, DashboardNavItem, DashboardPanel, DashboardSidebar, usePreference } from "@connextable/ui"

const sidebarPreference = {
  key: "sidebar-collapsed",
  defaultValue: () => false,
  validate: (value: unknown): value is boolean => typeof value === "boolean",
}

const { value: sidebarCollapsed, reset } = usePreference(sidebarPreference)
</script>

<template>
  <Dashboard v-model:sidebar-collapsed="sidebarCollapsed" collapsible-sidebar>
    <template #sidebar>
      <DashboardSidebar label="프로젝트 탐색">
        <DashboardNavGroup>
          <DashboardNavItem label="프로젝트" href="#projects" />
        </DashboardNavGroup>
      </DashboardSidebar>
    </template>

    <DashboardPanel>
      <section id="projects">
        <h1>프로젝트</h1>
        <Button variant="outline" @click="reset">사이드바 초기화</Button>
      </section>
    </DashboardPanel>
  </Dashboard>
</template>
