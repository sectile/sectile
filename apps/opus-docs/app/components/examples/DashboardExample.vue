<script setup lang="ts">
import {
  UIButton,
  UICopyToClipboard,
  UIDashboard,
  UIDashboardNavbar,
  UIDashboardNavGroup,
  UIDashboardNavItem,
  UIDashboardPanel,
  UIDashboardSidebar,
  useScrollSpy,
} from "@connextable/ui";
import { Check, FileText, LayoutGrid, Link2 } from "@lucide/vue";
import { computed, useTemplateRef } from "vue";

const sections = [
  { id: "dashboard-basic-overview", label: "개요", icon: LayoutGrid },
  { id: "dashboard-basic-notes", label: "메모", icon: FileText },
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
  <UIDashboard variant="inset">
    <template #sidebar>
      <UIDashboardSidebar label="본문 탐색">
        <template #header><slot name="brand">팀 공간</slot></template>
        <UIDashboardNavGroup label="팀 공간">
          <UIDashboardNavItem v-for="section in sections" :key="section.id">
            <a :href="`#${section.id}`" :aria-label="section.label"
              :aria-current="currentSection === section.id ? 'location' : undefined">
              <component :is="section.icon" aria-hidden="true" />
              <slot name="link" :section="section">{{ section.label }}</slot>
            </a>
          </UIDashboardNavItem>
        </UIDashboardNavGroup>
      </UIDashboardSidebar>
    </template>
    <UIDashboardPanel sticky-header>
      <template #header>
        <UIDashboardNavbar>
          <span class="ui-control-text" data-ui-control-size="sm"><slot name="title">문서</slot></span>
          <template #trailing>
            <UICopyToClipboard :value="sectionLink" v-slot="{ copy, copied, pending, status }">
              <span role="status">
                <span v-if="copied || status === 'failed'" class="ui-control-text" data-ui-control-size="sm">
                  {{ copied ? "링크 복사됨" : "링크 복사 실패" }}
                </span>
              </span>
              <UIButton :icon="copied ? Check : Link2" label="현재 섹션 링크 복사" title="현재 섹션 링크 복사"
                size="sm" variant="ghost" :loading="pending" @click="copy()" />
            </UICopyToClipboard>
          </template>
        </UIDashboardNavbar>
      </template>
      <div ref="content">
        <section v-for="section in sections" :id="section.id" :key="section.id" :aria-label="section.label" tabindex="-1">
          <slot name="section" :section="section" />
        </section>
      </div>
    </UIDashboardPanel>
  </UIDashboard>
</template>
