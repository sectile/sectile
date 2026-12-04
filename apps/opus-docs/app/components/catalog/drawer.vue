<script setup lang="ts">
import { computed, ref } from "vue";

const activeOnly = ref(false);
const failuresOnly = ref(false);
const filters = ref({ active: false, failed: false });
const deployments = [
  { name: "웹사이트 업데이트", status: "진행 중" },
  { name: "도움말 검색 개선", status: "실패" },
  { name: "문서 링크 수정", status: "완료" },
];
const conditionCount = computed(() => Number(activeOnly.value) + Number(failuresOnly.value));
const activeCount = computed(() => Number(filters.value.active) + Number(filters.value.failed));
const visible = computed(() => activeCount.value === 0 ? deployments : deployments.filter(item =>
  (filters.value.active && item.status === "진행 중") || (filters.value.failed && item.status === "실패")));

function resetDraft(open: boolean) {
  if (!open) return;
  activeOnly.value = filters.value.active;
  failuresOnly.value = filters.value.failed;
}

function applyFilters(close: () => void) {
  filters.value = { active: activeOnly.value, failed: failuresOnly.value };
  close();
}
</script>

<template>
  <section class="deployment-list" aria-label="배포 목록">
    <UIDrawer
      :trigger-label="activeCount ? `배포 필터 (${activeCount}개)` : '배포 필터'"
      side="right"
      :swipe-to-dismiss="false"
      title="배포 필터"
      description="배포 목록에 표시할 조건을 선택합니다."
      @update:open="resetDraft"
    >
      <template #body>
        <div class="filter-options">
          <UICheckbox v-model="activeOnly" label="진행 중인 배포" />
          <UICheckbox v-model="failuresOnly" label="실패한 배포" />
        </div>
      </template>
      <template #footer-leading>조건 {{ conditionCount }}개 선택</template>
      <template #actions="{ close }"><UIButton @click="applyFilters(close)">적용</UIButton></template>
    </UIDrawer>
    <ul>
      <li v-for="item in visible" :key="item.name">{{ item.name }} <UIBadge>{{ item.status }}</UIBadge></li>
    </ul>
  </section>
</template>

<style scoped>
.filter-options {
  display: grid;
  gap: var(--ui-space-sm);
}
.deployment-list { inline-size: min(100%, 22rem); }
.deployment-list ul { margin-block-start: var(--ui-space-sm); }
.deployment-list li + li { margin-block-start: var(--ui-space-xs); }
</style>
