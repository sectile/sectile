<script setup lang="ts">
import { File, Folder } from '@lucide/vue'
import { ref } from 'vue'

const items = [{ id: 'file', label: '파일', icon: File }, { id: 'folder', label: '폴더', icon: Folder }]
const selection = ref('file')
</script>

<template>
  <UIDashboard variant="inset">
    <UIDashboardPanel>
      <template #header>
        <UIDashboardNavbar>
          <span class="opus-control-text" data-opus-control-size="sm"><slot name="title">항목 목록</slot></span>
        </UIDashboardNavbar>
      </template>
      <ul class="dashboard-aside__items" role="list" aria-label="항목 목록">
        <li v-for="item in items" :key="item.id">
          <UIToggleButton :icon="item.icon" :label="item.label" size="lg" layout="inline" block
            :variant="selection === item.id ? 'soft' : 'outline'"
            :model-value="selection === item.id" @update:model-value="selection = item.id">
            <slot name="item" :item="item">{{ item.label }}</slot>
          </UIToggleButton>
        </li>
      </ul>
    </UIDashboardPanel>
    <template #aside>
      <UIDashboardPanel as="aside" aria-label="선택한 항목">
        <template #header>
          <UIDashboardNavbar>
            <span class="opus-control-text" data-opus-control-size="sm"><slot name="detail-title">항목 상세</slot></span>
          </UIDashboardNavbar>
        </template>
        <slot name="detail" :selection="selection">
          <p>{{ selection === "file" ? "검토 체크리스트.pdf" : "배포 자료 폴더" }}</p>
        </slot>
      </UIDashboardPanel>
    </template>
  </UIDashboard>
</template>

<style scoped>
.dashboard-aside__items {
  display: grid;
  gap: var(--opus-space-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
