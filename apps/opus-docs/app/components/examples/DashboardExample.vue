<script setup lang="ts">
import { useScrollSpy } from "@connextable/ui";
import { Check, FileText, LayoutGrid, Link2 } from "@lucide/vue";
import { computed, useTemplateRef } from "vue";

const sections = [
  { id: "dashboard-basic-overview", label: "개요", icon: LayoutGrid, notes: [
    "이번 주에는 도움말 검색과 첫 로그인 흐름을 개선합니다.",
    "수요일에 변경 사항을 확인하고 금요일에 배포합니다.",
  ] },
  { id: "dashboard-basic-notes", label: "메모", icon: FileText, notes: [
    "검색 결과가 없을 때 도움말 문의 링크를 연결합니다.",
    "신규 사용자가 첫 로그인 안내를 건너뛸 수 있는지 확인합니다.",
  ] },
] as const;

const content = useTemplateRef<HTMLElement>("content");
const { activeId } = useScrollSpy(
  () => Array.from(content.value?.querySelectorAll<HTMLElement>(":scope > section[id]") ?? [],
    element => ({ id: element.id, element })),
  { content, trackHash: true },
);
const currentSection = computed(() => activeId.value ?? sections[0].id);

function sectionLink() {
  const url = new URL(window.location.href);
  url.hash = currentSection.value;
  return url.href;
}
</script>

<template>
  <UIDashboard variant="inset" class="team-dashboard">
    <template #sidebar>
      <UIDashboardSidebar label="본문 탐색">
        <template #header>팀 공간</template>
        <UIDashboardNavGroup label="팀 공간">
          <UIDashboardNavItem v-for="section in sections" :key="section.id">
            <a :href="`#${section.id}`" :aria-label="section.label"
              :aria-current="currentSection === section.id ? 'location' : undefined">
              <component :is="section.icon" aria-hidden="true" />
              {{ section.label }}
            </a>
          </UIDashboardNavItem>
        </UIDashboardNavGroup>
      </UIDashboardSidebar>
    </template>
    <UIDashboardPanel sticky-header>
      <template #header>
        <UIDashboardNavbar>
          <span class="ui-control-text" data-ui-control-size="sm">주간 작업 계획</span>
          <template #trailing>
            <UICopyToClipboard :value="sectionLink" v-slot="{ action, copied, status }">
              <span role="status">
                <span v-if="copied || status === 'failed'" class="ui-control-text" data-ui-control-size="sm">
                  {{ copied ? "링크 복사됨" : "링크 복사 실패" }}
                </span>
              </span>
              <UIButton :icon="copied ? Check : Link2" label="현재 섹션 링크 복사" title="현재 섹션 링크 복사"
                size="sm" variant="ghost" :action="action" />
            </UICopyToClipboard>
          </template>
        </UIDashboardNavbar>
      </template>
      <div ref="content" class="team-dashboard__sections">
        <section v-for="section in sections" :id="section.id" :key="section.id" :aria-label="section.label" tabindex="-1">
          <h4>{{ section.label }}</h4>
          <ul><li v-for="note in section.notes" :key="note">{{ note }}</li></ul>
        </section>
      </div>
    </UIDashboardPanel>
  </UIDashboard>
</template>

<style scoped>
.team-dashboard__sections section {
  scroll-margin-block-start: calc(var(--ui-dashboard-navbar-height, 3.5rem) + 1px);
}
.team-dashboard__sections section + section { margin-block-start: var(--ui-space-xl); }
.team-dashboard__sections h4 { margin: 0 0 var(--ui-space-sm); }
</style>
