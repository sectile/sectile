<script setup lang="ts">
import { useActionBinding } from '@sectile/opus'
import { ref } from 'vue'

const query = ref('')

// Clearing makes the button unavailable; it stays focusable instead of dropping keyboard focus.
const clearQuery = useActionBinding({
  pending: false,
  canInvoke: () => query.value !== '',
  invoke: () => { query.value = '' },
})
const environments = [
  { value: 'production', label: '운영' },
  { value: 'stage', label: '검증' },
  { value: 'development', label: '개발' },
]
</script>

<template>
  <div class="environment-search">
    <UICombobox
      v-model:input-value="query"
      :options="environments"
      label="실행 환경"
      placeholder="이름으로 검색"
      empty-label="일치하는 환경이 없습니다"
    />
    <UIButton class="clear-query" size="sm" variant="ghost" :action="clearQuery">검색어 지우기</UIButton>
  </div>
</template>

<style scoped>
.environment-search {
  display: grid;
  gap: var(--opus-space-sm);
}

.clear-query {
  justify-self: start;
}
</style>
