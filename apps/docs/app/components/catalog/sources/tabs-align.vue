<script setup lang="ts">
const { align = 'start' } = defineProps<{ align?: 'start' | 'center' | 'end' }>()
const tab = defineModel<string>({ default: 'daily' })

const periods = [
  { value: 'daily', label: '일간' },
  { value: 'weekly', label: '주간' },
  { value: 'monthly', label: '월간' },
]
</script>

<template>
  <UITabs v-model="tab" :items="periods" :align label="집계 기간">
    <template #panel>
      <!-- 선택한 기간의 집계를 이곳에 둡니다. -->
      <WireframePlaceholder block size="sm" />
    </template>
  </UITabs>
</template>
