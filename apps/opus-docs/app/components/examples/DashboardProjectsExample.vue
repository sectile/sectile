<script setup lang="ts">
import { UIButton, UIDashboardNavItem, UIInput, UIToggleButton } from "@connextable/ui";
import { Archive, ArchiveRestore, ArrowDownUp, Grid2X2, LayoutGrid, List, Plus, Search, SearchX, Star } from "@lucide/vue";
import { computed, nextTick, ref, useId } from "vue";
import DashboardProjectLayout from "./compositions/DashboardProjectLayout.vue";
import WireframePlaceholder from "./WireframePlaceholder.vue";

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
const selectedProject = ref<number>();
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

function toggleProject(number: number) {
  selectedProject.value = selectedProject.value === number ? undefined : number;
}

async function addProject() {
  const number = projects.value.length + 1;
  projects.value.unshift({ number, favorite: false, archived: false });
  view.value = "all";
  query.value = "";
  selectedProject.value = number;
  await nextTick();
  document.getElementById(projectId(number))?.focus();
}
</script>

<template>
  <DashboardProjectLayout class="project-dashboard">
    <template #brand><WireframePlaceholder class="project-line project-line--title" /></template>
    <template #navigation>
      <UIDashboardNavItem>
        <button type="button" aria-label="모든 프로젝트" :aria-current="view === 'all' ? 'page' : 'false'"
          @click="view = 'all'">
          <LayoutGrid aria-hidden="true" /><WireframePlaceholder class="project-line" />
        </button>
      </UIDashboardNavItem>
      <UIDashboardNavItem>
        <button type="button" aria-label="즐겨찾기" :aria-current="view === 'favorites' ? 'page' : 'false'"
          @click="view = 'favorites'">
          <Star aria-hidden="true" /><WireframePlaceholder class="project-line project-line--short" />
        </button>
      </UIDashboardNavItem>
      <UIDashboardNavItem>
        <button type="button" aria-label="보관함" :aria-current="view === 'archive' ? 'page' : 'false'"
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
      <UIButton :icon="Grid2X2" label="그리드 보기" size="sm" variant="ghost"
        :aria-pressed="layout === 'grid'" @click="layout = 'grid'" />
      <UIButton :icon="List" label="목록 보기" size="sm" variant="ghost"
        :aria-pressed="layout === 'list'" @click="layout = 'list'" />
    </template>

    <ul v-if="visibleProjects.length" class="project-collection" :data-layout="layout" role="list" aria-label="프로젝트 목록">
      <li v-for="project in visibleProjects" :key="project.number" class="project-card">
        <WireframePlaceholder block class="project-thumbnail" />
        <button :id="projectId(project.number)" type="button" class="project-select" :aria-label="projectLabel(project.number)"
          :aria-pressed="selectedProject === project.number" @click="toggleProject(project.number)">
          <WireframePlaceholder class="project-line" />
          <WireframePlaceholder class="project-line project-line--short" />
        </button>
        <div class="project-actions">
          <UIToggleButton v-if="!project.archived" v-model="project.favorite" class="project-favorite" :icon="Star"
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
  --ui-dashboard-sidebar-width: min(12rem, 25cqi);
  --ui-dashboard-panel-padding: var(--ui-space-lg);
  --ui-dashboard-bar-padding-inline: var(--ui-space-lg);

  border-radius: var(--ui-radius-lg);
}

.project-dashboard :deep(.ui-dashboard-nav-group__label) {
  position: absolute;
  clip-path: inset(50%);
}

.project-dashboard :deep(.ui-dashboard-nav-item svg) {
  flex: none;
  inline-size: 1rem;
  block-size: 1rem;
}

@container ui-dashboard (inline-size > 42rem) {
  .project-dashboard :deep(.ui-dashboard-sidebar__header) {
    display: flex;
    align-items: center;
    box-sizing: border-box;
    min-block-size: var(--ui-dashboard-navbar-height, 3.5rem);
    padding: var(--ui-space-sm) calc(var(--ui-space-md) + var(--ui-control-padding-inline));
  }
}

.project-line { --wireframe-inline-size: 6rem; --wireframe-line-height: 0.5625rem; }
.project-line--title { --wireframe-inline-size: 8rem; --wireframe-line-height: 0.8125rem; }
.project-line--short { --wireframe-inline-size: 3.5rem; }

.project-collection {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
  gap: var(--ui-space-md);
  margin: 0;
  padding: 0;
  list-style: none;
}

.project-card {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  box-sizing: border-box;
  min-inline-size: 0;
  gap: var(--ui-space-sm);
  padding: var(--ui-space-sm);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}

.project-thumbnail { grid-column: 1 / -1; }

.project-select {
  display: grid;
  align-content: center;
  gap: var(--ui-space-xs);
  min-inline-size: 0;
  min-block-size: var(--ui-control-height-small);
  padding: 0;
  border: 0;
  border-radius: inherit;
  background: transparent;
  cursor: pointer;
}

.project-select > .project-line--short { --wireframe-line-height: 0.5rem; }

/* Extend card selection across the thumbnail and padding while leaving the actions independently clickable. */
.project-select::after {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  content: "";
}

.project-card:hover { background: var(--ui-color-surface-hover); }
.project-card:has(> .project-select[aria-pressed="true"]) { border-color: var(--ui-color-accent); }
.project-select:focus-visible { outline: none; }
.project-select:focus-visible::after {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: var(--ui-focus-ring-offset);
}

.project-actions {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: var(--ui-space-2xs);
}
.project-favorite[aria-pressed="true"] :deep(svg) { fill: currentColor; }
.project-collection[data-layout="list"] { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-sm); }
.project-collection[data-layout="list"] .project-card {
  grid-template-columns: var(--ui-control-height-small) minmax(0, 1fr) auto;
  min-block-size: var(--ui-control-height-large);
}
.project-collection[data-layout="list"] .project-thumbnail {
  grid-column: auto;
  aspect-ratio: 1;
}
.project-empty { display: grid; place-items: center; padding: var(--ui-space-lg); color: var(--ui-color-text-muted); }
.project-empty > span { position: absolute; clip-path: inset(50%); white-space: nowrap; }
</style>
