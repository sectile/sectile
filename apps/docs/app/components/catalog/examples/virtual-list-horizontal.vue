<script setup lang="ts">

const number = new Intl.NumberFormat('ko-KR')

// One walking record a day, counting back from December 14, 2026.
const rows = Array.from({ length: 1000 }, (_, index) => {
  const day = new Date(Date.UTC(2026, 11, 14) - index * 86_400_000)
  return {
    id: index + 1,
    date: `${day.getUTCFullYear()}년 ${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일`,
    steps: 2400 + (index * 7919) % 11_000,
  }
})
</script>

<template>
  <UIVirtualList class="history" axis="horizontal"
    :items="rows"
    :get-i-d="(row: typeof rows[number]) => row.id"
    :item-size="140"
    :initial-viewport="{ x: 0, y: 0, width: 724, height: 78 }"
    aria-label="날짜별 걸음 수 기록"
  >
    <template #item="{ value: row }">
      <span class="day">
        <span class="day__date">{{ row.date }}</span>
        <strong>{{ number.format(row.steps) }}걸음</strong>
      </span>
    </template>
  </UIVirtualList>
</template>

<style scoped>
.history {
  block-size: 5rem;
}

.day {
  display: grid;
  min-inline-size: 0;
}

.day__date {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
