<script setup lang="ts">
import { onMounted, onScopeDispose, ref } from "vue";
import DashboardAnatomy from "~/components/examples/DashboardAnatomy.vue";
import DashboardExample from "~/components/examples/DashboardExample.vue";
import layoutSource from "~/components/examples/DashboardExample.vue?example-code&raw";
import DashboardProjectsExample from "~/components/examples/DashboardProjectsExample.vue";
import projectsSource from "~/components/examples/DashboardProjectsExample.vue?example-code&raw";
import DashboardAsideExample from "~/components/examples/DashboardAsideExample.vue";
import asideSource from "~/components/examples/DashboardAsideExample.vue?example-code&raw";
import DashboardPanelSlotsExample from "~/components/examples/DashboardPanelSlotsExample.vue";
import panelSource from "~/components/examples/DashboardPanelSlotsExample.vue?example-code&raw";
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
      <PlaygroundExample id="dashboard-example" title="프로젝트 찾기와 열기"
        description="검색이나 작업 유형으로 프로젝트를 찾고 그리드와 목록을 전환합니다. 프로젝트를 열면 작업공간으로 이동합니다. 예제의 변경은 이 화면에서만 적용됩니다."
        :source="projectsSource" wide>
        <DashboardProjectsExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="examples" title="실전 예제">
      <PlaygroundExample id="dashboard-aside" title="목록과 상세 패널"
        description="선택한 문서의 내용이 aside 슬롯에 표시됩니다." :source="asideSource" wide>
        <DashboardAsideExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="composition-and-extension" title="조합과 확장">
      <PlaygroundExample id="dashboard-layout" title="사이드바와 본문"
        description="사이드바의 링크에서 본문의 해당 위치로 이동합니다." :source="layoutSource" wide>
        <DashboardExample />
      </PlaygroundExample>
      <PlaygroundExample id="dashboard-panel-slots" title="패널의 헤더와 툴바"
        description="필터는 toolbar에, 페이지 제목과 초기화는 header에 배치합니다."
        :source="panelSource" wide>
        <DashboardPanelSlotsExample />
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
