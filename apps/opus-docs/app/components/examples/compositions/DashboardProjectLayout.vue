<script setup lang="ts">
import {
  UIDashboard,
  UIDashboardNavbar,
  UIDashboardNavGroup,
  UIDashboardPanel,
  UIDashboardSidebar,
  UIDashboardToolbar,
} from "@connextable/ui";
</script>

<template>
  <UIDashboard variant="inset">
    <template #sidebar>
      <UIDashboardSidebar label="프로젝트 탐색">
        <template v-if="$slots.brand" #header><slot name="brand" /></template>
        <UIDashboardNavGroup label="프로젝트"><slot name="navigation" /></UIDashboardNavGroup>
      </UIDashboardSidebar>
    </template>

    <UIDashboardPanel as="section" aria-label="프로젝트" scroll-label="프로젝트 목록 스크롤 영역">
      <template #header>
        <UIDashboardNavbar>
          <slot name="title" />
          <template v-if="$slots.actions" #trailing><slot name="actions" /></template>
        </UIDashboardNavbar>
      </template>
      <template #toolbar>
        <UIDashboardToolbar label="프로젝트 보기 설정">
          <slot name="filters" />
          <template v-if="$slots.view" #trailing><slot name="view" /></template>
        </UIDashboardToolbar>
      </template>
      <slot />
    </UIDashboardPanel>
  </UIDashboard>
</template>
