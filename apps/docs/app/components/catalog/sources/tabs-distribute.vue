<script setup lang="ts">
type Distribute = 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | 'equal' | 'grow'

const { distribute = 'start' } = defineProps<{ distribute?: Distribute }>()
const tab = defineModel<string>({ default: 'daily' })

const periods = [
  { value: 'daily', label: '일간' },
  { value: 'weekly', label: '주간' },
  { value: 'monthly', label: '월간' },
]
</script>

<template>
  <UITabs v-model="tab" :items="periods" :distribute label="집계 기간">
    <template #panel>
      <!-- 선택한 기간의 집계를 이곳에 둡니다. -->
      <WireframePlaceholder block size="lg" />
    </template>
  </UITabs>
</template>
