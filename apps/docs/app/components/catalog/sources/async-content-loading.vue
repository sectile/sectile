<script lang="ts">
export interface StudioClass {
  readonly id: string
  readonly time: string
  readonly name: string
  readonly instructor: string
}
</script>

<script setup lang="ts">
import { defineDataSource } from '@sectile/opus'

// `readClasses` is the app's request for the classes of a day that still have a place.
const { readClasses } = defineProps<{
  readClasses: (day: string, options: { signal: AbortSignal }) => Promise<readonly StudioClass[]>
}>()

const classes = defineDataSource({ read: readClasses })
</script>

<template>
  <UIAsyncContent class="classes" :source="classes" query="금" loading-label="수업을 불러오는 중입니다.">
    <template #default="{ data }">
      <ul>
        <li v-for="item in data" :key="item.id"><strong>{{ item.name }}</strong><span>{{ item.time }}, {{ item.instructor }} 강사</span></li>
      </ul>
    </template>
    <!-- A screen reader is told `loading-label`, so the shapes stay silent. -->
    <template #loading>
      <ul aria-hidden="true">
        <li v-for="row in 5" :key="row"><UISkeleton :lines="2" /></li>
      </ul>
    </template>
  </UIAsyncContent>
</template>

<style scoped>
.classes { min-block-size: 18rem; }

ul {
  display: grid;
  align-content: start;
  gap: var(--opus-space-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}

li { display: grid; }

li > span { color: var(--opus-color-text-muted); }
</style>
