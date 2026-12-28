<script lang="ts">
export interface StudioClass {
  readonly id: string
  readonly time: string
  readonly name: string
  readonly left: number
}

const days = ['월', '수', '금', '일'].map(value => ({ value, label: `${value}요일` }))
</script>

<script setup lang="ts">
import { defineDataSource } from '@sectile/opus'
import { ref } from 'vue'

// `readClasses` is the app's request for the classes of a day that still have a place.
const { readClasses } = defineProps<{
  readClasses: (day: string, options: { signal: AbortSignal }) => Promise<readonly StudioClass[]>
}>()

const classes = defineDataSource({ read: readClasses })
const day = ref('수')
</script>

<template>
  <UIRadioGroup v-model="day" :options="days" orientation="horizontal" aria-label="요일" />
  <UIAsyncContent class="classes" :source="classes" :query="day" empty-label="남은 자리가 있는 수업이 없습니다.">
    <template #default="{ data }">
      <ul>
        <li v-for="item in data" :key="item.id">{{ item.time }} {{ item.name }}, {{ item.left }}자리 남음</li>
      </ul>
    </template>
  </UIAsyncContent>
</template>

<style scoped>
/* The space the list usually takes, so what follows stays in place while the first answer is on its way. */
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
