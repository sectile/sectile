<script setup lang="ts">
import {
  UIDashboard,
  UIDashboardNavbar,
  UIDashboardNavGroup,
  UIDashboardNavItem,
  UIDashboardPanel,
  UIDashboardSidebar,
} from "@connextable/ui";
import { Folder } from "@lucide/vue";
import { ref } from "vue";

const collapsed = ref(false);
const projectsExpanded = ref(true);
const page = ref<"projects" | "archive" | "library" | "profile" | "team">("projects");
const section = ref<"overview" | "activity">("overview");
const pages = {
  projects: "프로젝트 목록",
  archive: "보관함",
  library: "자료함",
  profile: "프로필",
  team: "팀 공간",
};
</script>

<template>
  <UIDashboard variant="inset" collapsible-sidebar v-model:sidebar-collapsed="collapsed">
    <template #sidebar>
      <UIDashboardSidebar label="상위 탐색">
        <template #header>
          <slot name="brand">작업 공간</slot>
        </template>
        <UIDashboardNavGroup label="전체 메뉴">
          <UIDashboardNavItem label="프로젝트" description="진행 중인 작업과 보관함" :icon="Folder"
            :active="page === 'projects' || page === 'archive'" v-model:expanded="projectsExpanded">
            <template #children>
              <UIDashboardNavItem label="프로젝트 목록" :current="page === 'projects' ? 'page' : undefined" @click="page = 'projects'" />
              <UIDashboardNavItem label="보관함" :current="page === 'archive' ? 'page' : undefined" @click="page = 'archive'" />
            </template>
          </UIDashboardNavItem>
          <UIDashboardNavItem label="자료함" :current="page === 'library' ? 'page' : undefined" @click="page = 'library'" />
          <UIDashboardNavItem label="프로필" short-label="계정" :current="page === 'profile' ? 'page' : undefined" @click="page = 'profile'" />
          <UIDashboardNavItem label="팀 공간" :current="page === 'team' ? 'page' : undefined" @click="page = 'team'">
            <template #media>
              <span>◆</span>
            </template>
          </UIDashboardNavItem>
        </UIDashboardNavGroup>
      </UIDashboardSidebar>
    </template>

    <UIDashboardPanel as="section" :aria-label="pages[page]">
      <template #header>
        <UIDashboardNavbar>
          <slot name="title">{{ pages[page] }}</slot>
        </UIDashboardNavbar>
      </template>
      <template v-if="page === 'projects'" #sidebar>
        <UIDashboardSidebar label="프로젝트 탐색">
          <UIDashboardNavGroup label="이 페이지">
            <UIDashboardNavItem label="개요" :current="section === 'overview' ? 'location' : undefined" @click="section = 'overview'" />
            <UIDashboardNavItem label="활동 기록" :current="section === 'activity' ? 'location' : undefined" @click="section = 'activity'" />
          </UIDashboardNavGroup>
        </UIDashboardSidebar>
      </template>
      <slot :page="page" :section="section">
        <p>{{ page === 'projects' ? (section === 'overview' ? '프로젝트 개요' : '프로젝트 활동 기록') : pages[page] }}</p>
      </slot>
    </UIDashboardPanel>
  </UIDashboard>
</template>
