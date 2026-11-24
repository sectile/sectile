<script setup lang="ts">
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
      <PlaygroundExample id="dashboard-aside" title="목록과 상세 패널"
        description="선택한 항목의 상세를 aside 슬롯에 표시합니다." :source="asideSource" wide>
        <LayoutExamplePreview compact>
          <DashboardAsideExample class="dashboard-wireframe">
            <template #title><WireframePlaceholder class="dashboard-wireframe__title" /></template>
            <div class="dashboard-wireframe__lines">
              <WireframePlaceholder v-for="index in 4" :key="index" />
            </div>
            <template #detail="{ selection }">
              <div class="dashboard-wireframe__lines dashboard-wireframe__detail">
                <WireframePlaceholder block />
                <WireframePlaceholder v-for="index in selection === 'file' ? 3 : 5" :key="index" />
              </div>
            </template>
          </DashboardAsideExample>
        </LayoutExamplePreview>
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="composition-and-extension" title="조합과 확장">
      <PlaygroundExample id="dashboard-layout" title="사이드바와 본문"
        description="사이드바의 링크에서 본문의 해당 위치로 이동합니다." :source="layoutSource" wide>
        <LayoutExamplePreview compact>
          <DashboardExample class="dashboard-wireframe dashboard-wireframe--navigation">
            <template #title><WireframePlaceholder class="dashboard-wireframe__title" /></template>
            <template #link><WireframePlaceholder class="dashboard-wireframe__link" /></template>
            <template #section>
              <div class="dashboard-wireframe__lines">
                <WireframePlaceholder class="dashboard-wireframe__title" />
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
          <DashboardPanelSlotsExample class="dashboard-wireframe">
            <template #title><WireframePlaceholder class="dashboard-wireframe__title" /></template>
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
.dashboard-wireframe {
  box-sizing: border-box;
  overflow: clip;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
}

.dashboard-wireframe--navigation {
  --ui-dashboard-sidebar-width: 11rem;
}

.dashboard-wireframe :deep(.ui-dashboard__primary) { display: grid; }

.dashboard-wireframe :deep(.ui-dashboard-panel) {
  display: flex;
  flex-direction: column;
}

.dashboard-wireframe :deep(.ui-dashboard-panel__body) { flex: 1; }

.dashboard-wireframe--navigation :deep(.ui-dashboard-nav-group__label) {
  position: absolute;
  clip-path: inset(50%);
}

.dashboard-wireframe__title { --wireframe-inline-size: 7rem; --wireframe-line-height: 0.625rem; }
.dashboard-wireframe__link { --wireframe-inline-size: 4rem; }

.dashboard-wireframe__lines {
  display: grid;
  gap: var(--ui-space-sm);
  margin-block-start: var(--ui-space-md);
}

.dashboard-wireframe__lines > :last-child { --wireframe-inline-size: 65%; }
.dashboard-wireframe__detail { max-inline-size: 14rem; }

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
