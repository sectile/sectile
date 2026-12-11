<template>
  <div class="dashboard-project-layout">
    <UIDashboardNavbar v-if="$slots.brand || $slots.actions" class="dashboard-project-layout__header">
      <slot name="brand" />
      <template v-if="$slots.actions" #trailing><slot name="actions" /></template>
    </UIDashboardNavbar>

    <UIDashboard>
      <template #sidebar>
        <UIDashboardSidebar label="프로젝트 탐색">
          <UIDashboardNavGroup><slot name="navigation" /></UIDashboardNavGroup>
        </UIDashboardSidebar>
      </template>

      <UIDashboardPanel as="section" aria-label="프로젝트" scroll-label="프로젝트 목록 스크롤 영역">
        <template #header>
          <UIDashboardNavbar><slot name="title" /></UIDashboardNavbar>
        </template>
        <template #toolbar>
          <UIDashboardToolbar label="프로젝트 보기 설정">
            <slot name="filters" />
            <template v-if="$slots.view" #trailing><slot name="view" /></template>
          </UIDashboardToolbar>
        </template>
        <slot />
      </UIDashboardPanel>

      <template v-if="$slots.detail" #aside>
        <UIDashboardPanel as="aside" aria-label="프로젝트 상세"><slot name="detail" /></UIDashboardPanel>
      </template>
    </UIDashboard>
  </div>
</template>
