<script setup lang="ts">
import { UIButton, UIDashboardNavItem, UIInput, UIToggleButton } from "@connextable/ui";
import { Archive, ArchiveRestore, ArrowDownUp, ArrowLeft, Grid2X2, LayoutGrid, List, Plus, Search, SearchX, Star } from "@lucide/vue";
import { computed, nextTick, ref, useId } from "vue";
import DashboardProjectLayout from "./compositions/DashboardProjectLayout.vue";
import WireframePlaceholder from "./WireframePlaceholder.vue";
import WorkspaceExample from "./WorkspaceExample.vue";

const id = useId();
const projects = ref(Array.from({ length: 13 }, (_, index) => ({
  number: index + 1,
  favorite: index % 3 === 0,
  archived: index === 12,
})));
const view = ref<"all" | "favorites" | "archive">("all");
const layout = ref<"grid" | "list">("grid");
const query = ref("");
const reverseOrder = ref(false);
const openProject = ref<number>();
const projectLabel = (number: number) => `프로젝트 ${number}`;
const projectId = (number: number) => `${id}-project-${number}`;

const visibleProjects = computed(() => {
  const match = query.value.trim();
  const matches = projects.value.filter(project =>
    project.archived === (view.value === "archive")
    && (view.value !== "favorites" || project.favorite)
    && projectLabel(project.number).includes(match),
  );
  return reverseOrder.value ? matches.reverse() : matches;
});

async function enterProject(number: number) {
  openProject.value = number;
  await nextTick();
  document.getElementById(`${id}-back`)?.focus({ preventScroll: true });
}

async function returnToProjects() {
  const number = openProject.value;
  openProject.value = undefined;
  await nextTick();
  if (number !== undefined) (document.getElementById(projectId(number)) ?? document.getElementById(`${id}-all`))?.focus();
}

function addProject() {
  const number = projects.value.length + 1;
  projects.value.unshift({ number, favorite: false, archived: false });
  view.value = "all";
  query.value = "";
  void enterProject(number);
}
</script>

<template>
  <WorkspaceExample v-if="openProject !== undefined" :label="projectLabel(openProject)" class="project-workspace">
    <template #navigation>
      <UIButton :id="`${id}-back`" :icon="ArrowLeft" label="프로젝트 목록으로 돌아가기" size="sm" variant="ghost"
        @click="returnToProjects" />
    </template>
  </WorkspaceExample>

  <DashboardProjectLayout v-else class="project-dashboard">
    <template #brand><WireframePlaceholder class="project-line project-line--title" /></template>
    <template #navigation>
      <UIDashboardNavItem>
        <button :id="`${id}-all`" type="button" aria-label="모든 프로젝트" :aria-current="view === 'all' ? 'page' : undefined"
          @click="view = 'all'">
          <LayoutGrid aria-hidden="true" /><WireframePlaceholder class="project-line" />
        </button>
      </UIDashboardNavItem>
      <UIDashboardNavItem>
        <button type="button" aria-label="즐겨찾기" :aria-current="view === 'favorites' ? 'page' : undefined"
          @click="view = 'favorites'">
          <Star aria-hidden="true" /><WireframePlaceholder class="project-line project-line--short" />
        </button>
      </UIDashboardNavItem>
      <UIDashboardNavItem>
        <button type="button" aria-label="보관함" :aria-current="view === 'archive' ? 'page' : undefined"
          @click="view = 'archive'">
          <Archive aria-hidden="true" /><WireframePlaceholder class="project-line project-line--short" />
        </button>
      </UIDashboardNavItem>
    </template>

    <template #title><WireframePlaceholder class="project-line project-line--title" /></template>
    <template #actions><UIButton :icon="Plus" label="프로젝트 추가" size="sm" @click="addProject" /></template>
    <template #filters><UIInput v-model="query" :icon="Search" label="프로젝트 검색" size="sm" clearable /></template>
    <template #view>
      <UIToggleButton v-model="reverseOrder" :icon="ArrowDownUp" label="정렬 순서 뒤집기" size="sm" variant="ghost" />
      <UIButton :icon="Grid2X2" label="그리드 보기" size="sm" :variant="layout === 'grid' ? 'soft' : 'ghost'"
        :aria-pressed="layout === 'grid'" @click="layout = 'grid'" />
      <UIButton :icon="List" label="목록 보기" size="sm" :variant="layout === 'list' ? 'soft' : 'ghost'"
        :aria-pressed="layout === 'list'" @click="layout = 'list'" />
    </template>

    <ul v-if="visibleProjects.length" class="project-collection" :data-layout="layout" role="list" aria-label="프로젝트 목록">
      <li v-for="project in visibleProjects" :key="project.number" class="project-card">
        <button :id="projectId(project.number)" type="button" class="project-open" :aria-label="projectLabel(project.number)"
          @click="enterProject(project.number)">
          <WireframePlaceholder block />
          <span class="project-lines">
            <WireframePlaceholder class="project-line" />
            <WireframePlaceholder class="project-line project-line--short" />
          </span>
        </button>
        <div class="project-actions">
          <UIToggleButton v-if="!project.archived" v-model="project.favorite" :icon="Star"
            :label="`${projectLabel(project.number)} 즐겨찾기`" size="sm" variant="ghost" />
          <UIButton :icon="project.archived ? ArchiveRestore : Archive" size="sm" variant="ghost"
            :label="`${projectLabel(project.number)} ${project.archived ? '복원' : '보관'}`" @click="project.archived = !project.archived" />
        </div>
      </li>
    </ul>
    <div v-else class="project-empty" role="status">
      <SearchX aria-hidden="true" />
      <span>표시할 프로젝트가 없습니다.</span>
    </div>
  </DashboardProjectLayout>
</template>

<style scoped>
.project-dashboard {
  --ui-dashboard-height: 28rem;
  --ui-dashboard-sidebar-width: min(12rem, 25cqi);
  --ui-dashboard-nav-item-height: var(--ui-control-height-small);
  --ui-dashboard-panel-padding: var(--ui-space-lg);
  --ui-dashboard-bar-padding-inline: var(--ui-space-lg);

  border-radius: var(--ui-radius-lg);
}

.project-workspace { --wireframe-workspace-height: 28rem; }

.project-dashboard :deep(.ui-dashboard-nav-group__label) {
  position: absolute;
  clip-path: inset(50%);
}

.project-dashboard :deep(.ui-dashboard-nav-item svg) {
  flex: none;
  inline-size: 1rem;
  block-size: 1rem;
}

.project-line { --wireframe-inline-size: 6rem; }
.project-line--title { --wireframe-inline-size: 8rem; --wireframe-line-height: 0.625rem; }
.project-line--short { --wireframe-inline-size: 3.5rem; }

.project-collection {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
  gap: var(--ui-space-md);
  margin: 0;
  padding: 0;
  list-style: none;
}

.project-card { position: relative; min-inline-size: 0; }

.project-open {
  display: grid;
  box-sizing: border-box;
  inline-size: 100%;
  min-inline-size: 0;
  gap: var(--ui-space-md);
  padding: var(--ui-space-sm);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
  cursor: pointer;
}

.project-open:hover { background: var(--ui-color-surface-hover); }
.project-open:focus-visible { outline: var(--ui-focus-ring-width) solid var(--ui-color-focus); }
.project-lines { display: grid; gap: var(--ui-space-xs); }
.project-actions { position: absolute; inset-block-start: var(--ui-space-sm); inset-inline-end: var(--ui-space-sm); display: flex; }
.project-collection[data-layout="list"] { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-xs); }
.project-collection[data-layout="list"] .project-open {
  grid-template-columns: 2.5rem minmax(0, 1fr);
  align-items: center;
  padding-inline-end: calc(2 * var(--ui-control-height-small) + var(--ui-space-sm));
}
.project-empty { display: grid; place-items: center; padding: var(--ui-space-lg); color: var(--ui-color-text-muted); }
.project-empty > span { position: absolute; clip-path: inset(50%); white-space: nowrap; }
</style>
