<script setup lang="ts">
import { ResetIcon, useActionBinding } from '@sectile/opus'
import { ListFilter } from '@lucide/vue'
import { computed, ref } from 'vue'

const active = ref(false)
// Resetting makes the button unavailable; it stays focusable instead of dropping keyboard focus.
const resetFilter = useActionBinding({
  pending: false,
  canInvoke: active,
  invoke: () => { active.value = false },
})
const tasks = [
  { title: '사용자 안내 문서', reviewed: false },
  { title: '배포 체크리스트', reviewed: true },
  { title: '업데이트 공지', reviewed: true },
]
const visible = computed(() => active.value ? tasks.filter(task => !task.reviewed) : tasks)
</script>

<template>
  <UIDashboard variant="inset">
    <UIDashboardPanel floating-footer>
      <template #header>
        <UIDashboardNavbar title="문서 검토">
          <template #trailing><UIIconButton :icon="ResetIcon" label="필터 초기화" size="sm" variant="ghost" :action="resetFilter" /></template>
        </UIDashboardNavbar>
      </template>
      <template #toolbar>
        <UIDashboardToolbar label="목록 필터">
          <UIToggleButton v-model="active" :icon="ListFilter" label="검토 대기만 보기" size="sm" variant="ghost" />
        </UIDashboardToolbar>
      </template>
      <ul class="review-list" aria-label="검토할 문서">
        <li v-for="task in visible" :key="task.title">
          {{ task.title }} <UIBadge :tone="task.reviewed ? 'success' : 'neutral'">{{ task.reviewed ? "완료" : "대기" }}</UIBadge>
        </li>
      </ul>
      <template #footer><span role="status">검토 목록 {{ visible.length }}개</span></template>
    </UIDashboardPanel>
  </UIDashboard>
</template>

<style scoped>
.review-list { display: grid; gap: var(--opus-space-sm); margin: 0; padding: 0; list-style: none; }
.review-list li { display: flex; align-items: center; flex-wrap: wrap; gap: var(--opus-space-xs); }
</style>
