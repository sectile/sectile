<script setup lang="ts">
import { type DateValue } from '@sectile/opus'

const picked = defineModel<DateValue | null>('picked', { default: null })

const initial = { year: 2026, month: 8, day: 24 }
const nextRelease = { year: 2026, month: 9, day: 3 }
</script>

<template>
  <UICalendar v-model="picked" :default-highlighted-value="initial" label="배포 날짜">
    <template #footer="{ navigate }">
      <div class="release-actions">
        <UIButton size="sm" variant="outline" @click="picked = nextRelease; navigate(nextRelease)">다음 배포일</UIButton>
        <UIButton size="sm" variant="ghost" :disabled="!picked" @click="picked = null">지우기</UIButton>
      </div>
    </template>
  </UICalendar>
</template>

<style scoped>
.release-actions {
  display: flex;
  justify-content: space-between;
  gap: var(--opus-space-sm);
}
</style>
