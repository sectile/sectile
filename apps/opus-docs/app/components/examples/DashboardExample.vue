<script setup lang="ts">
import {
  UIDashboard,
  UIDashboardNavbar,
  UIDashboardNavGroup,
  UIDashboardNavItem,
  UIDashboardPanel,
  UIDashboardSidebar,
} from "@connextable/ui";

const sections = [
  { id: "dashboard-basic-overview", label: "개요" },
  { id: "dashboard-basic-notes", label: "메모" },
];
</script>

<template>
  <UIDashboard>
    <template #sidebar>
      <UIDashboardSidebar label="프로젝트">
        <UIDashboardNavGroup label="팀 공간">
          <UIDashboardNavItem v-for="section in sections" :key="section.id">
            <a :href="`#${section.id}`" :aria-label="section.label"><slot name="link" :section="section">{{ section.label }}</slot></a>
          </UIDashboardNavItem>
        </UIDashboardNavGroup>
      </UIDashboardSidebar>
    </template>
    <UIDashboardPanel>
      <template #header><UIDashboardNavbar><slot name="title" /></UIDashboardNavbar></template>
      <section v-for="section in sections" :id="section.id" :key="section.id" :aria-label="section.label" tabindex="-1">
        <slot name="section" :section="section" />
      </section>
    </UIDashboardPanel>
  </UIDashboard>
</template>
