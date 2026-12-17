<script setup lang="ts">
import { FileSpreadsheet, FileText, Folder } from '@lucide/vue'
import { computed, ref } from 'vue'

const files = [
  { id: 'checklist', label: '출시 점검표.pdf', icon: FileText, kind: 'PDF 문서', size: '1.2MB', modified: '12월 16일 14:20', owner: '김서연' },
  { id: 'budget', label: '1분기 마케팅 예산.xlsx', icon: FileSpreadsheet, kind: '스프레드시트', size: '348KB', modified: '12월 15일 09:42', owner: '이도윤' },
  { id: 'assets', label: '홍보 이미지', icon: Folder, kind: '폴더', size: '파일 18개', modified: '12월 12일 17:05', owner: '김서연' },
]
const selection = ref('checklist')
const selected = computed(() => files.find(file => file.id === selection.value)!)
</script>

<template>
  <UIDashboard variant="inset">
    <UIDashboardPanel>
      <template #header>
        <UIDashboardNavbar title="최근 파일" />
      </template>
      <ul class="dashboard-aside__items" role="list" aria-label="최근 파일">
        <li v-for="file in files" :key="file.id">
          <UIToggleButton :icon="file.icon" :label="file.label" size="lg" layout="inline" block
            :variant="selection === file.id ? 'soft' : 'outline'"
            :model-value="selection === file.id" @update:model-value="selection = file.id">
            {{ file.label }}
          </UIToggleButton>
        </li>
      </ul>
    </UIDashboardPanel>
    <template #aside>
      <UIDashboardPanel as="aside" aria-label="파일 정보">
        <template #header>
          <UIDashboardNavbar title="파일 정보" />
        </template>
        <dl class="dashboard-aside__details">
          <dt>이름</dt><dd>{{ selected.label }}</dd>
          <dt>종류</dt><dd>{{ selected.kind }}</dd>
          <dt>크기</dt><dd>{{ selected.size }}</dd>
          <dt>수정한 시각</dt><dd>{{ selected.modified }}</dd>
          <dt>소유자</dt><dd>{{ selected.owner }}</dd>
        </dl>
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

.dashboard-aside__details {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: var(--opus-space-xs) var(--opus-space-md);
  margin: 0;
}

.dashboard-aside__details dt {
  color: var(--opus-color-text-muted);
}

.dashboard-aside__details dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
