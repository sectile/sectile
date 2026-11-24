<script setup lang="ts">
import {
  UIDashboard,
  UIDashboardNavbar,
  UIDashboardNavGroup,
  UIDashboardNavItem,
  UIDashboardPanel,
  UIDashboardSidebar,
  useScrollSpy,
} from "@connextable/ui";
import { FileText, LayoutGrid } from "@lucide/vue";
import { useTemplateRef } from "vue";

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
</script>

<template>
  <UIDashboard variant="inset">
    <template #sidebar>
      <UIDashboardSidebar label="본문 탐색">
        <template #header><slot name="brand">팀 공간</slot></template>
        <UIDashboardNavGroup label="팀 공간">
          <UIDashboardNavItem v-for="section in sections" :key="section.id">
            <a :href="`#${section.id}`" :aria-label="section.label"
              :aria-current="(activeId ?? sections[0].id) === section.id ? 'location' : undefined">
              <component :is="section.icon" aria-hidden="true" />
              <slot name="link" :section="section">{{ section.label }}</slot>
            </a>
          </UIDashboardNavItem>
        </UIDashboardNavGroup>
      </UIDashboardSidebar>
    </template>
    <UIDashboardPanel>
      <template #header><UIDashboardNavbar><slot name="title">문서</slot></UIDashboardNavbar></template>
      <div ref="content">
        <section v-for="section in sections" :id="section.id" :key="section.id" :aria-label="section.label" tabindex="-1">
          <slot name="section" :section="section" />
        </section>
      </div>
    </UIDashboardPanel>
  </UIDashboard>
</template>
