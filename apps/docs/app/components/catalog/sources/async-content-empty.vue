<script lang="ts">
export interface StudioClass {
  readonly id: string
  readonly time: string
  readonly name: string
}

const days = ['월', '금', '토', '일'].map(value => ({ value, label: `${value}요일` }))
</script>

<script setup lang="ts">
import { defineDataSource } from '@sectile/opus'
import { ref } from 'vue'

// `readClasses` is the app's request for the evening classes of a day that still have a place.
const { readClasses } = defineProps<{
  readClasses: (day: string, options: { signal: AbortSignal }) => Promise<readonly StudioClass[]>
}>()

const classes = defineDataSource({ read: readClasses })
const day = ref('금')
</script>

<template>
  <UIRadioGroup v-model="day" :options="days" orientation="horizontal" aria-label="요일" />
  <UIAsyncContent class="classes" :source="classes" :query="day" empty-label="예약할 저녁 수업이 없습니다.">
    <template #default="{ data }">
      <ul>
        <li v-for="item in data" :key="item.id">{{ item.time }} {{ item.name }}</li>
      </ul>
    </template>
    <template #empty>
      <span>예약할 저녁 수업이 없습니다.</span>
      <UIButton size="sm" variant="outline" @click="day = '월'">월요일 수업 보기</UIButton>
    </template>
  </UIAsyncContent>
</template>

<style scoped>
.classes { min-block-size: 9rem; }

ul {
  display: grid;
  align-content: start;
  gap: var(--opus-space-xs);
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
