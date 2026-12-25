<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { computed } from 'vue'

const sizes = [
  { id: 'small', label: '작게' },
  { id: 'medium', label: '보통' },
  { id: 'large', label: '크게' },
]

const names = defineModel<boolean>('names', { default: true })
const dates = defineModel<boolean>('dates', { default: false })
const size = defineModel<string>('size', { default: 'medium' })

const items = computed(() => [
  { id: 'names', label: '사진 이름', parentID: null, checked: names.value },
  { id: 'dates', label: '촬영 날짜', parentID: null, checked: dates.value },
  ...sizes.map((item, index) => ({
    ...item, parentID: null, radio: true, checked: size.value === item.id, separatorBefore: index === 0,
  })),
])
const handlers = defineComponentHandlers('MenuButton', {
  'invoke'(id) {
    if (id === 'names') names.value = !names.value
    else if (id === 'dates') dates.value = !dates.value
    else size.value = id
  },
})
</script>

<template>
  <UIMenuButton label="앨범 보기 설정" trigger-label="보기" :items v-bind="handlers" />
</template>
