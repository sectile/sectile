<script setup lang="ts">
import { File, Folder } from "@lucide/vue";
import { onMounted, onScopeDispose, ref } from "vue";
import DashboardAnatomy from "~/components/examples/DashboardAnatomy.vue";
import DashboardExample from "~/components/examples/DashboardExample.vue";
import layoutSource from "~/components/examples/DashboardExample.vue?example-code&raw";
import DashboardProjectsExample from "~/components/examples/DashboardProjectsExample.vue";
import projectsSource from "~/components/examples/compositions/DashboardProjectLayout.vue?example-code&raw";
import DashboardAsideExample from "~/components/examples/DashboardAsideExample.vue";
import asideSource from "~/components/examples/DashboardAsideExample.vue?example-code&raw";
import DashboardPanelSlotsExample from "~/components/examples/DashboardPanelSlotsExample.vue";
import panelSource from "~/components/examples/DashboardPanelSlotsExample.vue?example-code&raw";
import DashboardNavigationExample from "~/components/examples/DashboardNavigationExample.vue";
import navigationSource from "~/components/examples/DashboardNavigationExample.vue?example-code&raw";
import LayoutExamplePreview from "~/components/examples/LayoutExamplePreview.vue";
import WireframePlaceholder from "~/components/examples/WireframePlaceholder.vue";
import { dashboardParts } from "~/data/dashboard-parts";

definePageMeta({
  title: "UIDashboard",
  description: "프로젝트나 문서를 찾고 작업을 시작할 수 있도록 탐색, 상단 바, 본문을 배치합니다.",
  visualStates: false,
  componentParts: Object.keys(dashboardParts),
});

const route = useRoute();
const router = useRouter();
const selectedPart = ref("UIDashboardPanel");

function selectLinkedPart(hash: string) {
  const name = hash.slice(1);
  if (Object.hasOwn(dashboardParts, name)) selectedPart.value = name;
}

onMounted(() => selectLinkedPart(route.hash));
// Re-select the part when the current sidebar link is activated again.
const removeRouteHook = router.afterEach((to) => {
  if (to.path === route.path) selectLinkedPart(to.hash);
});
onScopeDispose(removeRouteHook);
</script>

<template>
  <div>
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <PlaygroundExample id="dashboard-example" title="프로젝트 찾기와 선택"
        description="목록을 스크롤하는 동안 검색과 보기 설정을 사용할 수 있습니다. 항목을 누르면 목록 안에서 선택됩니다. 슬롯에는 서비스의 탐색, 필터, 목록을 연결합니다."
        :source="projectsSource" wide>
        <LayoutExamplePreview><DashboardProjectsExample /></LayoutExamplePreview>
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="examples" title="실전 예제">
      <PlaygroundExample id="dashboard-navigation" title="바깥 탐색과 패널 사이드바"
        description="바깥 탐색을 접어도 대표 표시가 남습니다. 프로젝트 목록에서는 패널 안쪽의 메뉴로 개요와 활동 기록을 오갑니다."
        :source="navigationSource" wide>
        <LayoutExamplePreview>
          <DashboardNavigationExample class="dashboard-wireframe--nested">
            <template #brand><WireframePlaceholder class="layout-preview-title" /></template>
            <template #title><WireframePlaceholder class="layout-preview-title" /></template>
            <template #default="{ page, section }">
              <div class="dashboard-wireframe__lines dashboard-wireframe__section">
                <WireframePlaceholder block />
                <WireframePlaceholder v-for="index in page === 'projects' && section === 'activity' ? 5 : 3" :key="index" />
              </div>
            </template>
          </DashboardNavigationExample>
        </LayoutExamplePreview>
      </PlaygroundExample>
      <PlaygroundExample id="dashboard-aside" title="목록과 상세 패널"
        description="선택한 항목의 상세를 aside 슬롯에 표시합니다." :source="asideSource" wide>
        <LayoutExamplePreview compact>
          <DashboardAsideExample class="dashboard-wireframe--split">
            <template #title><WireframePlaceholder class="layout-preview-title" /></template>
            <template #detail-title><WireframePlaceholder class="layout-preview-title" /></template>
            <template #item="{ item }">
              <span class="dashboard-wireframe__item-lines" :data-item="item.id">
                <WireframePlaceholder />
                <WireframePlaceholder class="dashboard-wireframe__link" />
              </span>
            </template>
            <template #detail="{ selection }">
              <div class="dashboard-wireframe__lines dashboard-wireframe__detail">
                <div class="dashboard-wireframe__detail-preview">
                  <WireframePlaceholder block />
                  <component :is="selection === 'file' ? File : Folder" aria-hidden="true" />
                </div>
                <WireframePlaceholder v-for="index in 3" :key="index" />
              </div>
            </template>
          </DashboardAsideExample>
        </LayoutExamplePreview>
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="composition-and-extension" title="조합과 확장">
      <PlaygroundExample id="dashboard-layout" title="사이드바와 본문"
        description="사이드바에서 본문 섹션으로 이동하고, 헤더에서 현재 섹션의 링크를 복사합니다." :source="layoutSource" wide>
        <LayoutExamplePreview compact>
          <DashboardExample class="dashboard-wireframe--navigation">
            <template #brand><WireframePlaceholder class="layout-preview-title" /></template>
            <template #title><WireframePlaceholder class="layout-preview-title" /></template>
            <template #link><WireframePlaceholder class="dashboard-preview-nav-label" /></template>
            <template #section>
              <div class="dashboard-wireframe__lines dashboard-wireframe__section">
                <WireframePlaceholder class="dashboard-wireframe__section-title" />
                <WireframePlaceholder v-for="index in 3" :key="index" />
              </div>
            </template>
          </DashboardExample>
        </LayoutExamplePreview>
      </PlaygroundExample>
      <PlaygroundExample id="dashboard-panel-slots" title="패널의 헤더와 툴바"
        description="필터는 toolbar에, 페이지 제목과 초기화는 header에 배치합니다."
        :source="panelSource" wide>
        <LayoutExamplePreview compact>
          <DashboardPanelSlotsExample>
            <template #title><WireframePlaceholder class="layout-preview-title" /></template>
            <template #summary><WireframePlaceholder class="dashboard-wireframe__link" /></template>
            <template #default="{ filtered }">
              <div class="dashboard-wireframe__lines" role="status" :aria-label="filtered ? '항목 1개' : '항목 3개'">
                <WireframePlaceholder v-for="index in filtered ? 1 : 3" :key="index" />
              </div>
            </template>
            <template #footer><WireframePlaceholder class="dashboard-wireframe__link" /></template>
          </DashboardPanelSlotsExample>
        </LayoutExamplePreview>
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <section class="dashboard-anatomy" aria-labelledby="dashboard-parts-title">
      <span v-for="(_, name) in dashboardParts" :id="name" :key="name" class="dashboard-anatomy__anchor" aria-hidden="true" />
      <h2 id="dashboard-parts-title" data-playground-heading tabindex="-1">구성도</h2>
      <p>영역이나 컴포넌트 이름을 가리키면 해당 위치에 점선과 이름이 표시됩니다.</p>
      <DashboardAnatomy v-model="selectedPart" />
    </section>
  </div>
</template>

<style scoped>
.dashboard-wireframe--nested :deep(:is(.ui-dashboard-nav-item__name, .ui-dashboard-nav-item__description)) {
  display: block;
  min-block-size: 0.5rem;
  max-inline-size: 100%;
  border-radius: var(--ui-radius-full);
  background: var(--ui-color-divider);
  font-size: 0;
}

.dashboard-wireframe--nested :deep(.ui-dashboard-nav-item__name) { inline-size: 4rem; }

.dashboard-wireframe--nested :deep(.ui-dashboard-nav-item__description) {
  inline-size: 6.5rem;
  margin-block-start: var(--ui-space-xs);
}

.dashboard-wireframe--navigation {
  --ui-dashboard-panel-sticky-offset: var(--playground-sticky-height);
}

.dashboard-wireframe--navigation :deep(.ui-dashboard-panel__body > div > section) {
  scroll-margin-block-start: calc(var(--ui-dashboard-navbar-height, 3.5rem) + 1px);
}

.dashboard-wireframe--navigation :deep(.ui-dashboard-panel__body > div > section + section) {
  margin-block-start: var(--ui-space-3xl);
}

.dashboard-wireframe--split :deep(.ui-dashboard__primary .ui-dashboard-panel__body > ul) {
  display: grid;
  gap: var(--ui-space-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}

.dashboard-wireframe--split :deep(.ui-dashboard__primary .ui-button) {
  justify-content: flex-start;
  border-color: var(--ui-color-divider);
}

.dashboard-wireframe--split :deep(.ui-dashboard__primary .ui-button[aria-pressed="true"]) {
  border-color: var(--ui-color-accent);
}

.dashboard-wireframe__item-lines {
  --wireframe-line-height: 0.5625rem;
  display: grid;
  gap: var(--ui-space-sm);
  inline-size: 8rem;
  min-inline-size: 0;
}

.dashboard-wireframe__item-lines[data-item="folder"] > :first-child { --wireframe-inline-size: 80%; }
.dashboard-wireframe__link { --wireframe-inline-size: 4rem; --wireframe-line-height: 0.5rem; }

.dashboard-wireframe__lines {
  --wireframe-line-height: 0.5625rem;
  display: grid;
  gap: var(--ui-space-md);
  margin-block-start: var(--ui-space-md);
}

.dashboard-wireframe__lines > :last-child { --wireframe-inline-size: 65%; }

.dashboard-wireframe__section {
  max-inline-size: 42rem;
  margin-block-start: 0;
}

.dashboard-wireframe__section-title {
  --wireframe-inline-size: 7rem;
  --wireframe-line-height: 0.75rem;
  margin-block-end: var(--ui-space-xs);
}

.dashboard-wireframe__detail {
  max-inline-size: 14rem;
  margin-block-start: 0;
}

.dashboard-wireframe__detail-preview {
  display: grid;
  place-items: center;
}

.dashboard-wireframe__detail-preview > * { grid-area: 1 / 1; }

.dashboard-wireframe__detail-preview > svg {
  inline-size: 1.5rem;
  block-size: 1.5rem;
  color: var(--ui-color-text-muted);
}

.dashboard-anatomy {
  margin-block-end: 3rem;
}

.dashboard-anatomy h2 {
  margin: 0;
  font-size: 1.5rem;
}

.dashboard-anatomy__anchor {
  display: block;
  scroll-margin-block-start: 2rem;
}

.dashboard-anatomy p {
  margin: 0.625rem 0 var(--ui-space-lg);
  color: var(--ui-color-text-muted);
}

</style>
