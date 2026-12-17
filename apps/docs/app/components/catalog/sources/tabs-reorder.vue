<script setup lang="ts">
import { CloseIcon } from '@sectile/opus'
import { computed, ref } from 'vue'

const reports = [
  { value: 'weekly', label: '주간 보고' },
  { value: 'monthly', label: '월간 보고' },
  { value: 'quarterly', label: '분기 보고' },
  { value: 'yearly', label: '연간 보고' },
]

const open = ref(reports.map(report => report.value))
const tab = ref('weekly')
const items = computed(() => open.value.flatMap(value => reports.filter(report => report.value === value)))
const closed = computed(() => reports.filter(report => !open.value.includes(report.value)))

function close(value: string) {
  const index = open.value.indexOf(value)
  open.value = open.value.filter(id => id !== value)
  // Closing the selected tab selects a neighboring tab.
  if (tab.value === value) tab.value = open.value[index] ?? open.value[index - 1] ?? ''
}

function reopen() {
  const next = closed.value[0]
  if (!next) return
  open.value = [...open.value, next.value]
  tab.value = next.value
}
</script>

<template>
  <UITabs v-model="tab" :items reorderable label="열린 보고서" @reorder-request="open = [...$event]">
    <template #tab-end="{ item, disabled }">
      <UIIconButton :icon="CloseIcon" :label="`${item.label} 닫기`" size="sm" variant="ghost" :disabled @click="close(item.value)" />
    </template>
    <template #end>
      <UIButton size="sm" variant="outline" :disabled="!closed.length" @click="reopen">닫은 탭 열기</UIButton>
    </template>
    <template #panel>
      <!-- Place the selected report's content here. -->
      <WireframePlaceholder block size="lg" />
    </template>
    <template #empty>
      <p>열려 있는 보고서가 없습니다.</p>
    </template>
  </UITabs>
</template>
