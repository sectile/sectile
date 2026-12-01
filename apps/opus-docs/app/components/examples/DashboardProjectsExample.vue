<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { Archive, ArchiveRestore, ArrowDownUp, Grid2X2, LayoutGrid, List, Plus, Search, SearchX, Star } from "@lucide/vue";
import { computed, nextTick, ref, useId } from "vue";
import DashboardProjectLayout from "./compositions/DashboardProjectLayout.vue";

const id = useId();
const views = [
  { value: "all", label: "전체", icon: LayoutGrid },
  { value: "favorites", label: "즐겨찾기", icon: Star },
  { value: "archive", label: "보관함", icon: Archive },
] as const;
const projects = ref(Array.from({ length: 13 }, (_, index) => ({
  number: index + 1,
  favorite: index % 3 === 0,
  archived: index === 12,
})));
const view = ref<typeof views[number]["value"]>("all");
const layout = ref<"grid" | "list">("grid");
const query = ref("");
const reverseOrder = ref(false);
const selectedProject = ref<number | undefined>(1);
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
const viewTitle = computed(() => view.value === "all" ? "전체 프로젝트" : views.find(item => item.value === view.value)?.label);
const activeProject = computed(() => visibleProjects.value.find(project => project.number === selectedProject.value));
const projectDetails = computed(() => {
  const project = activeProject.value;
  return project ? [
    { id: "status", label: "상태", value: project.archived ? "보관됨" : "활성" },
    ...(project.archived ? [] : [{ id: "favorite", label: "즐겨찾기", value: project.favorite ? "등록됨" : "미등록" }]),
  ] : [];
});

function toggleProject(number: number) {
  selectedProject.value = selectedProject.value === number ? undefined : number;
}

const addProjectHandlers = defineComponentHandlers("Button", {
  async onClick() {
    const number = projects.value.length + 1;
    projects.value.unshift({ number, favorite: false, archived: false });
    view.value = "all";
    query.value = "";
    selectedProject.value = number;
    await nextTick();
    document.getElementById(projectId(number))?.focus();
  },
});
</script>

<template>
  <DashboardProjectLayout>
    <template #brand><strong class="project-heading">팀 작업 공간</strong></template>
    <template #navigation>
      <UIDashboardNavItem v-for="item in views" :key="item.value" :label="item.label" :icon="item.icon"
        :current="view === item.value ? 'page' : undefined" @click="view = item.value" />
    </template>

    <template #title>
      <strong class="project-heading">{{ viewTitle }}</strong>
    </template>
    <template #actions><UIButton :icon="Plus" label="프로젝트 추가" size="sm" v-bind="addProjectHandlers" /></template>
    <template #filters><UIInput v-model="query" :icon="Search" label="프로젝트 검색" placeholder="프로젝트 검색" size="sm" clearable /></template>
    <template #view>
      <UIToggleButton v-model="reverseOrder" :icon="ArrowDownUp" label="정렬 순서 뒤집기" size="sm" variant="ghost" />
      <UIButton :icon="Grid2X2" label="그리드 보기" size="sm" variant="ghost"
        :aria-pressed="layout === 'grid'" @click="layout = 'grid'" />
      <UIButton :icon="List" label="목록 보기" size="sm" variant="ghost"
        :aria-pressed="layout === 'list'" @click="layout = 'list'" />
    </template>

    <ul v-if="visibleProjects.length" class="project-collection" :data-layout="layout" role="list" aria-label="프로젝트 목록">
      <li v-for="project in visibleProjects" :key="project.number" class="project-card">
        <span class="project-thumbnail" aria-hidden="true" />
        <UIPrimitive :id="projectId(project.number)" as="button" type="button" class="project-select" :aria-label="projectLabel(project.number)"
          :aria-pressed="selectedProject === project.number" @click="toggleProject(project.number)">
          {{ projectLabel(project.number) }}
        </UIPrimitive>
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
    <template #detail>
      <div v-if="activeProject" class="project-detail">
        <strong class="project-heading">{{ projectLabel(activeProject.number) }}</strong>
        <UIDescriptionList :items="projectDetails" density="compact" />
      </div>
      <p v-else class="project-detail-empty">프로젝트를 선택하세요.</p>
    </template>
  </DashboardProjectLayout>
</template>

<style scoped>
.project-heading {
  font-size: var(--ui-font-size-body-sm);
  font-weight: 650;
}

.project-detail { display: grid; gap: var(--ui-space-sm); }
.project-detail-empty {
  margin: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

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

.project-thumbnail {
  grid-column: 1 / -1;
  aspect-ratio: 16 / 9;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-surface-muted);
}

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
  color: var(--ui-color-text);
  font: inherit;
  font-size: var(--ui-font-size-body-sm);
  text-align: start;
  overflow-wrap: anywhere;
  cursor: pointer;
}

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
