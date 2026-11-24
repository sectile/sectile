<script setup lang="ts">
import {
  UIBadge, UIButton, UIDashboard, UIDashboardNavbar, UIDashboardNavGroup, UIDashboardNavItem,
  UIDashboardPanel, UIDashboardSidebar, UIDashboardToolbar, UIDescriptionList, UIDialog, UIDialogContent,
  UIDialogDescription, UIDialogOverlay, UIDialogPortal, UIDialogTitle, UIDialogTrigger, UIEditable, UIInput,
  UISelect, UIToggleButton, UIWorkspace,
} from "@connextable/ui";
import { Archive, ArchiveRestore, ArrowLeft, ArrowUpRight, Grid2X2, LayoutGrid, List, Plus, Printer, Scissors, Search, Stamp, Star } from "@lucide/vue";
import { computed, nextTick, ref, useId, useTemplateRef } from "vue";

const kinds = {
  stamp: { label: "도장", icon: Stamp },
  print: { label: "인쇄", icon: Printer },
  cut: { label: "커팅", icon: Scissors },
} as const;
type Kind = keyof typeof kinds;
type View = "all" | "favorites" | "archive" | Kind;
type Project = { id: string; name: string; kind: Kind; updated: number; favorite?: boolean; archived?: boolean };
const projects = ref<Project[]>([
  { id: "shipping", name: "입출고 확인 도장", kind: "stamp", updated: Date.UTC(2026, 10, 23), favorite: true },
  { id: "studio", name: "스튜디오 안내 엽서", kind: "print", updated: Date.UTC(2026, 10, 22) },
  { id: "labels", name: "포장 라벨 재단", kind: "cut", updated: Date.UTC(2026, 10, 21), favorite: true },
  { id: "review", name: "검수 승인 도장", kind: "stamp", updated: Date.UTC(2026, 10, 20) },
  { id: "posters", name: "전시 안내 포스터", kind: "print", updated: Date.UTC(2026, 10, 19) },
  { id: "samples", name: "재단 샘플 시트", kind: "cut", updated: Date.UTC(2026, 10, 18) },
  { id: "receipt", name: "접수 날짜 도장", kind: "stamp", updated: Date.UTC(2026, 10, 17) },
  { id: "cards", name: "제품 카드 인쇄", kind: "print", updated: Date.UTC(2026, 10, 16) },
  { id: "catalog", name: "이전 시즌 제품 안내서", kind: "print", updated: Date.UTC(2026, 10, 10), archived: true },
]);
const navigation = [
  { id: "all", name: "모든 프로젝트", icon: LayoutGrid },
  { id: "favorites", name: "즐겨찾기", icon: Star },
  { id: "archive", name: "보관함", icon: Archive },
] as const;
const kindOptions = Object.entries(kinds).map(([value, { label }]) => ({ value, label }));
const sortOptions = [{ value: "updated", label: "최근 수정순" }, { value: "name", label: "이름순" }];
const dates = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeZone: "Asia/Seoul" });
const view = ref<View>("all");
const layout = ref<"grid" | "list">("grid");
const search = ref("");
const sort = ref<string | null>("updated");
const active = ref<Project>();
const lastId = ref("shipping");
const lastProject = computed(() => projects.value.find(project => project.id === lastId.value && !project.archived));
const draftName = ref("");
const draftKind = ref<string | null>("stamp");
const createOpen = ref(false);
const formError = ref("");
const fixtureId = useId();
const workspaceHeading = useTemplateRef<HTMLHeadingElement>("workspaceHeading");
const dashboardHeading = useTemplateRef<HTMLHeadingElement>("dashboardHeading");
let returnId = "";
let nextProjectId = 1;

const visible = computed(() => {
  const match = search.value.trim().toLocaleLowerCase("ko-KR");
  return projects.value.filter(project => {
    if (Boolean(project.archived) !== (view.value === "archive")) return false;
    if (view.value === "favorites" && !project.favorite) return false;
    if (view.value in kinds && project.kind !== view.value) return false;
    return `${project.name} ${kinds[project.kind].label}`.toLocaleLowerCase("ko-KR").includes(match);
  }).sort((a, b) => sort.value === "name" ? a.name.localeCompare(b.name, "ko-KR") : b.updated - a.updated);
});

function changeView(next: View) {
  view.value = next;
  search.value = "";
}

async function openProject(project: Project, triggerId: string) {
  returnId = triggerId;
  lastId.value = project.id;
  active.value = project;
  await nextTick();
  workspaceHeading.value?.focus({ preventScroll: true });
}

async function returnToProjects() {
  active.value = undefined;
  await nextTick();
  (document.getElementById(returnId) ?? dashboardHeading.value)?.focus();
}

function createProject() {
  const name = draftName.value.trim();
  if (!name) {
    formError.value = "프로젝트 이름을 입력하세요.";
    return;
  }

  const kind = draftKind.value && Object.hasOwn(kinds, draftKind.value) ? draftKind.value as Kind : "stamp";
  const project: Project = { id: `project-${nextProjectId++}`, name, kind, updated: Date.now() };
  projects.value.unshift(project);
  createOpen.value = false;
  changeView("all");
  void openProject(project, `${fixtureId}-open-${project.id}`);
}

function resetDraft(open: boolean) {
  if (!open) return;
  draftName.value = "";
  draftKind.value = "stamp";
  formError.value = "";
}
</script>

<template>
  <div class="projects-example">
    <UIWorkspace v-if="active" label="프로젝트 제작 시트" inspector-label="프로젝트 정보" class="projects-workspace">
      <template #header>
        <div class="project-workspace-heading">
          <UIButton :icon="ArrowLeft" size="sm" variant="ghost" @click="returnToProjects">프로젝트</UIButton>
          <h3 ref="workspaceHeading" tabindex="-1">{{ active.name }}</h3>
        </div>
      </template>
      <div class="project-workspace-preview">
        <div class="project-sheet" :data-kind="active.kind">
          <span class="project-sheet__mark"><component :is="kinds[active.kind].icon" aria-hidden="true" /></span>
          <strong>{{ active.name }}</strong>
        </div>
      </div>
      <template #inspector>
        <UIDescriptionList density="compact" :items="[
          { id: 'name', label: '이름' },
          { id: 'kind', label: '작업 유형', value: kinds[active.kind].label },
          { id: 'updated', label: '수정', value: dates.format(active.updated) },
        ]">
          <template #value="{ item }">
            <UIEditable v-if="item.id === 'name'" v-model="active.name" label="프로젝트 이름" :allow-empty="false" />
          </template>
        </UIDescriptionList>
      </template>
      <template #status><span>{{ kinds[active.kind].label }} 작업공간</span></template>
    </UIWorkspace>

    <UIDashboard v-else variant="inset" class="projects-dashboard">
      <template #sidebar>
        <UIDashboardSidebar label="프로젝트 탐색">
          <template #header><span class="project-brand">제작팀</span></template>
          <UIDashboardNavGroup label="프로젝트">
            <UIDashboardNavItem v-for="item in navigation" :key="item.id">
              <button type="button" :aria-current="view === item.id ? 'page' : 'false'" @click="changeView(item.id)">
                <component :is="item.icon" aria-hidden="true" />{{ item.name }}
              </button>
            </UIDashboardNavItem>
          </UIDashboardNavGroup>
          <UIDashboardNavGroup label="작업 유형">
            <UIDashboardNavItem v-for="(kind, id) in kinds" :key="id">
              <button type="button" :aria-current="view === id ? 'page' : 'false'" @click="changeView(id)">
                <component :is="kind.icon" aria-hidden="true" />{{ kind.label }}
              </button>
            </UIDashboardNavItem>
          </UIDashboardNavGroup>
        </UIDashboardSidebar>
      </template>

      <UIDashboardPanel as="section" :aria-labelledby="`${fixtureId}-title`" scroll-label="프로젝트 목록 스크롤 영역">
        <template #header>
          <UIDashboardNavbar>
            <h3 :id="`${fixtureId}-title`" ref="dashboardHeading" class="projects-heading" tabindex="-1">프로젝트</h3>
            <template #trailing>
              <UIDialog v-model:open="createOpen" @update:open="resetDraft">
                <UIDialogTrigger as-child><UIButton :id="`${fixtureId}-create`" :icon="Plus" size="sm">새 프로젝트</UIButton></UIDialogTrigger>
                <UIDialogPortal>
                  <UIDialogOverlay />
                  <UIDialogContent>
                    <UIDialogTitle>새 프로젝트</UIDialogTitle>
                    <UIDialogDescription>작업 목록에 표시할 이름과 작업 유형을 지정합니다.</UIDialogDescription>
                    <form :id="`${fixtureId}-form`" class="project-create-form" @submit.prevent="createProject">
                      <label :for="`${fixtureId}-draft`">프로젝트 이름</label>
                      <UIInput :id="`${fixtureId}-draft`" v-model="draftName" autocomplete="off" :maxlength="72"
                        :aria-invalid="formError ? 'true' : undefined" :aria-describedby="formError ? `${fixtureId}-error` : undefined"
                        @update:model-value="formError = ''" />
                      <p v-if="formError" :id="`${fixtureId}-error`" class="project-form-error" role="alert">{{ formError }}</p>
                      <span :id="`${fixtureId}-draft-kind`">작업 유형</span>
                      <UISelect v-model="draftKind" :options="kindOptions" :aria-labelledby="`${fixtureId}-draft-kind`" />
                    </form>
                    <template #actions><UIButton type="submit" :form="`${fixtureId}-form`">만들기</UIButton></template>
                  </UIDialogContent>
                </UIDialogPortal>
              </UIDialog>
            </template>
          </UIDashboardNavbar>
        </template>

        <template #toolbar>
          <UIDashboardToolbar label="프로젝트 필터">
            <UIInput v-model="search" :icon="Search" label="프로젝트 검색" placeholder="프로젝트 검색" size="sm" clearable />
            <template #trailing>
              <UISelect v-model="sort" :options="sortOptions" label="프로젝트 정렬" size="sm" />
              <div class="project-view-toggle" role="group" aria-label="보기 방식">
                <UIButton :icon="Grid2X2" label="그리드 보기" size="sm" :variant="layout === 'grid' ? 'soft' : 'ghost'"
                  :aria-pressed="layout === 'grid'" @click="layout = 'grid'" />
                <UIButton :icon="List" label="목록 보기" size="sm" :variant="layout === 'list' ? 'soft' : 'ghost'"
                  :aria-pressed="layout === 'list'" @click="layout = 'list'" />
              </div>
            </template>
          </UIDashboardToolbar>
        </template>

        <div v-if="view === 'all' && !search.trim() && lastProject" class="resume-project">
          <div><span>이어서 작업</span><strong>{{ lastProject.name }}</strong></div>
          <UIButton :id="`${fixtureId}-resume`" :trailing-icon="ArrowUpRight" variant="outline" size="sm"
            @click="openProject(lastProject, `${fixtureId}-resume`)">작업공간 열기</UIButton>
        </div>

        <ul v-if="visible.length" class="project-collection" :data-layout="layout" role="list" aria-label="프로젝트 목록">
          <li v-for="project in visible" :key="project.id" class="project-card">
            <button :id="`${fixtureId}-open-${project.id}`" type="button" class="project-open" :aria-label="`${project.name} 작업공간 열기`"
              @click="openProject(project, `${fixtureId}-open-${project.id}`)">
              <span class="project-thumbnail" :data-kind="project.kind" aria-hidden="true">
                <span class="project-thumbnail__sheet">
                  <span>{{ project.kind === 'stamp' ? '검수' : '' }}</span><span /><span />
                </span>
              </span>
              <span class="project-information">
                <strong>{{ project.name }}</strong>
                <span class="project-meta"><UIBadge>{{ kinds[project.kind].label }}</UIBadge><time :datetime="new Date(project.updated).toISOString()">{{ dates.format(project.updated) }}</time></span>
              </span>
            </button>
            <div class="project-actions">
              <UIToggleButton v-if="!project.archived" v-model="project.favorite" :icon="Star" :label="`${project.name} 즐겨찾기`" variant="ghost" size="sm" />
              <UIButton :icon="project.archived ? ArchiveRestore : Archive" :label="`${project.name} ${project.archived ? '복원' : '보관'}`"
                variant="ghost" size="sm" @click="project.archived = !project.archived" />
            </div>
          </li>
        </ul>
        <p v-else class="project-empty" role="status">{{ search.trim() ? '검색 결과가 없습니다.' : '이 목록에 표시할 프로젝트가 없습니다.' }}</p>
      </UIDashboardPanel>
    </UIDashboard>
  </div>
</template>

<style scoped>
.projects-example { min-inline-size: 0; }
.projects-dashboard {
  --ui-dashboard-height: 28rem;
  --ui-dashboard-sidebar-height: auto;
  --ui-dashboard-sidebar-width: min(12rem, 25cqi);
  --ui-dashboard-nav-item-height: var(--ui-control-height-small);
  --ui-dashboard-nav-item-font-size: var(--ui-font-size-body-sm);
  --ui-dashboard-panel-padding: var(--ui-space-lg);
  --ui-dashboard-bar-padding-inline: var(--ui-space-lg);

  border-radius: var(--ui-radius-lg);
}

.project-brand,
.projects-heading,
.project-workspace-heading h3 { margin: 0; font-weight: 650; overflow-wrap: anywhere; }
.project-brand { font-size: var(--ui-font-size-body); }
.projects-heading { font-size: var(--ui-font-size-lg); }
.project-workspace-heading h3 { font-size: var(--ui-font-size-body); }
.projects-dashboard :deep(.ui-dashboard-nav-item svg) { flex: none; inline-size: 1rem; block-size: 1rem; }
.project-view-toggle,
.project-actions,
.project-workspace-heading { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-xs); }
.project-workspace-heading { gap: var(--ui-space-md); }
.project-create-form { display: grid; gap: var(--ui-space-sm); }
.project-form-error { margin: 0; color: var(--ui-color-danger); font-size: var(--ui-font-size-body-sm); }

.resume-project {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-lg);
  margin-block-end: var(--ui-space-lg);
  padding: var(--ui-space-md);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-accent-soft);
  overflow-wrap: anywhere;
}
.resume-project > div { display: grid; gap: var(--ui-space-xs); }
.resume-project span { color: var(--ui-color-accent); font-size: var(--ui-font-size-metadata); }

.project-collection {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
  gap: var(--ui-space-md);
  margin: 0;
  padding: 0;
  list-style: none;
}
.project-collection[data-layout="list"] { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-xs); }
.project-card { position: relative; min-inline-size: 0; }
.project-open {
  display: grid;
  box-sizing: border-box;
  inline-size: 100%;
  min-inline-size: 0;
  padding: 0;
  overflow: clip;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.project-open:hover { border-color: var(--ui-color-border-hover); background: var(--ui-color-surface-hover); }
.project-open:focus-visible { outline: var(--ui-focus-ring-width) solid var(--ui-color-focus); outline-offset: var(--ui-space-2xs); }
.project-thumbnail {
  --project-ink: var(--ui-color-danger);

  display: grid;
  min-block-size: 6.25rem;
  place-items: center;
  background: color-mix(in srgb, var(--project-ink) 9%, var(--ui-color-surface));
  color: var(--project-ink);
}
.project-thumbnail[data-kind="print"] { --project-ink: var(--ui-color-accent); }
.project-thumbnail[data-kind="cut"] { --project-ink: var(--ui-color-success); }
.project-thumbnail__sheet {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: center;
  gap: var(--ui-space-xs);
  box-sizing: border-box;
  inline-size: min(62%, 9rem);
  aspect-ratio: 1.65;
  padding: var(--ui-space-sm);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-xs);
  background: var(--ui-color-surface);
  box-shadow: var(--ui-shadow-elevated);
}
.project-thumbnail__sheet > span { min-inline-size: 0; }
.project-thumbnail[data-kind="stamp"] .project-thumbnail__sheet > span {
  display: grid;
  aspect-ratio: 1;
  place-items: center;
  overflow: clip;
  border: 1px solid currentColor;
  border-radius: var(--ui-radius-xs);
  font-size: var(--ui-font-size-caption);
  white-space: nowrap;
}
.project-thumbnail[data-kind="stamp"] .project-thumbnail__sheet > span:first-child { border-radius: 50%; }
.project-thumbnail[data-kind="print"] .project-thumbnail__sheet { grid-template-columns: 1fr 1.5fr; }
.project-thumbnail[data-kind="print"] .project-thumbnail__sheet > span:first-child {
  grid-row: 1 / 3;
  block-size: 100%;
  background: var(--ui-color-accent-soft);
}
.project-thumbnail[data-kind="print"] .project-thumbnail__sheet > span:not(:first-child) { border-block-start: 1px solid currentColor; }
.project-thumbnail[data-kind="cut"] .project-thumbnail__sheet > span {
  aspect-ratio: .75;
  border: 1px dashed currentColor;
  border-radius: var(--ui-radius-sm) var(--ui-radius-sm) var(--ui-radius-xs) var(--ui-radius-xs);
}
.project-information { display: grid; min-inline-size: 0; gap: var(--ui-space-xs); padding: var(--ui-space-sm); overflow-wrap: anywhere; }
.project-meta { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-xs); }
.project-meta time { color: var(--ui-color-text-muted); font-size: var(--ui-font-size-caption); }
.project-actions { position: absolute; inset-block-start: var(--ui-space-xs); inset-inline-end: var(--ui-space-xs); }
.project-collection[data-layout="list"] .project-open { grid-template-columns: 2.75rem minmax(0, 1fr); padding-inline-end: 5rem; }
.project-collection[data-layout="list"] .project-thumbnail { min-block-size: 0; }
.project-collection[data-layout="list"] .project-thumbnail__sheet { inline-size: 1.25rem; padding: 0; border-color: currentColor; box-shadow: none; }
.project-collection[data-layout="list"] .project-thumbnail__sheet > span { display: none; }
.project-empty { margin: 0; padding-block: var(--ui-space-2xl); color: var(--ui-color-text-muted); text-align: center; }

.projects-workspace {
  --ui-workspace-height: 28rem;

  overflow: clip;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-lg);
}
.project-workspace-preview { display: grid; min-block-size: 100%; place-items: center; padding: var(--ui-space-xl); }
.project-sheet {
  display: grid;
  gap: var(--ui-space-sm);
  place-items: center;
  inline-size: min(100%, 18rem);
  min-block-size: 10rem;
  padding: var(--ui-space-lg);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-xs);
  background: var(--ui-color-surface);
  box-shadow: var(--ui-shadow-elevated);
  text-align: center;
  overflow-wrap: anywhere;
}
.project-sheet__mark { color: var(--ui-color-accent); }
.project-sheet[data-kind="stamp"] .project-sheet__mark { color: var(--ui-color-danger); }
</style>
