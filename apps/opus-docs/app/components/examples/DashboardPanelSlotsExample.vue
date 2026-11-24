<script setup lang="ts">
import { UIButton, UIToggleButton, UIDashboard, UIDashboardNavbar, UIDashboardPanel, UIDashboardToolbar } from "@connextable/ui";
import { ListFilter, RotateCcw } from "@lucide/vue";
import { ref } from "vue";

const active = ref(false);
</script>

<template>
  <UIDashboard variant="inset">
    <UIDashboardPanel>
      <template #header>
        <UIDashboardNavbar>
          <slot name="title" />
          <template #trailing><UIButton :icon="RotateCcw" label="초기화" size="sm" variant="ghost" @click="active = false" /></template>
        </UIDashboardNavbar>
      </template>
      <template #toolbar>
        <UIDashboardToolbar label="목록 필터">
          <UIToggleButton v-model="active" :icon="ListFilter" label="목록 필터 적용" size="sm" variant="ghost" />
          <template v-if="$slots.summary" #trailing><slot name="summary" :filtered="active" /></template>
        </UIDashboardToolbar>
      </template>
      <slot :filtered="active" />
      <template v-if="$slots.footer" #footer><slot name="footer" /></template>
    </UIDashboardPanel>
  </UIDashboard>
</template>
