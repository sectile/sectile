<script setup lang="ts">
import { onMounted, onScopeDispose, ref } from "vue";
import DashboardAnatomy from "~/components/examples/DashboardAnatomy.vue";
import DashboardExample from "~/components/examples/DashboardExample.vue";
import layoutSource from "~/components/examples/DashboardExample.vue?example-code&raw";
import projectSources from "~/components/examples/DashboardProjectsExample.vue?example-files&raw";
import asideSource from "~/components/examples/DashboardAsideExample.vue?example-code&raw";
import DashboardPanelSlotsExample from "~/components/examples/DashboardPanelSlotsExample.vue";
import panelSource from "~/components/examples/DashboardPanelSlotsExample.vue?example-code&raw";
import navigationSource from "~/components/examples/DashboardNavigationExample.vue?example-code&raw";
import LayoutExampleGallery from "~/components/examples/LayoutExampleGallery.vue";
import LayoutExamplePreview from "~/components/examples/LayoutExamplePreview.vue";
import WireframePlaceholder from "~/components/examples/WireframePlaceholder.vue";
import { dashboardParts } from "~/data/dashboard-parts";
import { layoutExampleById } from "~/data/layout-examples";

definePageMeta({
  title: "Dashboard",
  description: "프로젝트나 문서를 찾고 작업을 시작할 수 있도록 탐색, 상단 바, 본문을 배치합니다.",
  visualStates: false,
  componentParts: Object.keys(dashboardParts),
});

const route = useRoute();
const router = useRouter();
const selectedPart = ref("UIDashboardPanel");
const asideExample = layoutExampleById.get("dashboard-aside")!;
const projectsExample = layoutExampleById.get("dashboard-example")!;
const navigationExample = layoutExampleById.get("dashboard-navigation")!;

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
    <PlaygroundExampleSection id="usage" title="화면 예제">
      <LayoutExampleGallery layout="dashboard" />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="examples" title="예제 코드">
      <PlaygroundExample :id="asideExample.id" :title="asideExample.title" :source="asideSource" />
      <PlaygroundExample :id="projectsExample.id" :title="projectsExample.title" :sources="projectSources" />
      <PlaygroundExample :id="navigationExample.id" :title="navigationExample.title"
        description="바깥 사이드바를 접으면 각 항목의 대표 표시를 남길 수 있습니다."
        :source="navigationSource" />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="composition-and-extension" title="조합과 확장">
      <PlaygroundExample id="dashboard-layout" title="사이드바 링크를 본문에 연결하기"
        description="헤더의 버튼으로 현재 선택된 섹션의 링크를 복사합니다." :source="layoutSource" wide>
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
      <PlaygroundExample id="dashboard-panel-slots" title="헤더와 툴바에 조작 배치하기"
        description="header에 패널 제목과 상단 동작을, toolbar에 본문에 적용할 조작을 배치합니다."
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
.dashboard-wireframe--navigation {
  --ui-dashboard-panel-sticky-offset: var(--playground-sticky-height);
}

.dashboard-wireframe--navigation :deep(.ui-dashboard-panel__body > div > section) {
  scroll-margin-block-start: calc(var(--ui-dashboard-navbar-height, 3.5rem) + 1px);
}

.dashboard-wireframe--navigation :deep(.ui-dashboard-panel__body > div > section + section) {
  margin-block-start: var(--ui-space-3xl);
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
