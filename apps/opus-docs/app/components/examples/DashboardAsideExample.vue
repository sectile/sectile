<script setup lang="ts">
import { UIButton, UIDashboard, UIDashboardNavbar, UIDashboardPanel } from "@connextable/ui";
import { File, Folder } from "@lucide/vue";
import { ref } from "vue";

const items = [{ id: "file", label: "파일", icon: File }, { id: "folder", label: "폴더", icon: Folder }];
const selection = ref("file");
</script>

<template>
  <UIDashboard>
    <UIDashboardPanel>
      <template #header><UIDashboardNavbar><slot name="title" /></UIDashboardNavbar></template>
      <UIButton v-for="item in items" :key="item.id" :icon="item.icon" :label="item.label" size="sm"
        :variant="selection === item.id ? 'soft' : 'ghost'" :aria-pressed="selection === item.id" @click="selection = item.id" />
      <slot />
    </UIDashboardPanel>
    <template #aside>
      <UIDashboardPanel as="aside" variant="subtle" aria-label="선택한 항목">
        <slot name="detail" :selection="selection" />
      </UIDashboardPanel>
    </template>
  </UIDashboard>
</template>
