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
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <PlaygroundExample id="dashboard-layout" title="사이드바 링크를 본문에 연결하기"
        description="사이드바에서 메모를 골라 해당 제목으로 이동합니다. 헤더의 버튼은 현재 섹션 링크를 복사합니다." :source="layoutSource" wide>
        <LayoutExamplePreview compact>
          <DashboardExample class="dashboard-navigation-demo" />
        </LayoutExamplePreview>
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="examples" title="실전 예제">
      <LayoutExampleGallery layout="dashboard" />
      <PlaygroundExample :id="asideExample.id" :title="asideExample.title" :source="asideSource">
        <UIAnchor :to="`/layout-preview/${asideExample.id}`">{{ asideExample.title }} 화면 예제 열기</UIAnchor>
      </PlaygroundExample>
      <PlaygroundExample :id="projectsExample.id" :title="projectsExample.title" :sources="projectSources">
        <UIAnchor :to="`/layout-preview/${projectsExample.id}`">{{ projectsExample.title }} 화면 예제 열기</UIAnchor>
      </PlaygroundExample>
      <PlaygroundExample :id="navigationExample.id" :title="navigationExample.title"
        description="바깥 사이드바를 접으면 각 항목의 대표 표시를 남길 수 있습니다."
        :source="navigationSource">
        <UIAnchor :to="`/layout-preview/${navigationExample.id}`">{{ navigationExample.title }} 화면 예제 열기</UIAnchor>
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="composition-and-extension" title="조합과 확장">
      <PlaygroundExample id="dashboard-panel-slots" title="헤더와 툴바에 조작 배치하기"
        description="툴바에서 검토 대기 문서만 표시합니다. 헤더의 초기화 버튼으로 전체 목록을 되돌립니다."
        :source="panelSource" wide>
        <LayoutExamplePreview compact>
          <DashboardPanelSlotsExample />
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
.dashboard-navigation-demo {
  --ui-dashboard-panel-sticky-offset: var(--playground-sticky-height);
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
