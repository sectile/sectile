<script setup lang="ts">
import {
  UIDashboard,
  UIDashboardNavbar,
  UIDashboardNavGroup,
  UIDashboardNavItem,
  UIDashboardPanel,
  UIDashboardSidebar,
} from "@connextable/ui";
import { FileText, LayoutGrid } from "@lucide/vue";
import { onMounted, onUnmounted, ref } from "vue";

const sections = [
  { id: "dashboard-basic-overview", label: "개요", icon: LayoutGrid },
  { id: "dashboard-basic-notes", label: "메모", icon: FileText },
] as const;

const currentSection = ref<string>(sections[0].id);

function syncCurrentSection() {
  const id = window.location.hash.slice(1);
  currentSection.value = sections.find(section => section.id === id)?.id ?? sections[0].id;
}

onMounted(() => {
  syncCurrentSection();
  window.addEventListener("hashchange", syncCurrentSection);
});
onUnmounted(() => window.removeEventListener("hashchange", syncCurrentSection));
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
    <UIDashboardPanel>
      <template #header><UIDashboardNavbar><slot name="title">문서</slot></UIDashboardNavbar></template>
      <section v-for="section in sections" :id="section.id" :key="section.id" :aria-label="section.label" tabindex="-1">
        <slot name="section" :section="section" />
      </section>
    </UIDashboardPanel>
  </UIDashboard>
</template>
