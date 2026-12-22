<script setup lang="ts">
import { type DateValue } from '@sectile/opus'

const picked = defineModel<DateValue | null>('picked', { default: null })

const initial = { year: 2026, month: 8, day: 24 }
const releases = new Map([['2026-8-5', 2], ['2026-8-12', 1], ['2026-8-20', 3], ['2026-8-24', 1], ['2026-8-27', 5]])
const releaseCount = ({ year, month, day }: DateValue) => releases.get(`${year}-${month}-${day}`)

function describeReleases(date: DateValue) {
  const count = releaseCount(date)
  return count ? `배포 ${count}건` : undefined
}
</script>

<template>
  <div class="release-calendar">
    <UICalendar
      v-model="picked"
      :default-highlighted-value="initial"
      :cell-description="describeReleases"
      label="배포 건수 달력"
    >
      <template #day="{ value, text }">
        <span class="release-day">
          {{ text }}
          <small>{{ releaseCount(value) ? `${releaseCount(value)}건` : '' }}</small>
        </span>
      </template>
    </UICalendar>
  </div>
</template>

<style scoped>
.release-calendar {
  --opus-calendar-width: 26rem;
  --opus-calendar-cell-ratio: 1.1;
}

.release-day {
  display: grid;
  justify-items: center;
  line-height: 1.3;
}

.release-day small {
  min-block-size: 1.3em;
  font-size: var(--opus-font-size-caption);
}
</style>
