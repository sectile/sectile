<script setup lang="ts">
const days = ["월요일", "화요일", "수요일"];

const times = ["09:00", "10:30", "13:00", "14:30"];

const rows = days.map(day => times.map(time => `${day} ${time}`));

const taken = [rows[0]![1]!, rows[1]![0]!, rows[2]![2]!];

const selection = defineModel<string | null>("selection", { default: null });
</script>

<template>
  <div class="example-surface__bar"><strong>회의실 예약 시간</strong></div>
  <UIGrid v-model="selection" :rows="rows" :disabled-items="taken" label="회의실 예약 시간">
    <UIGridRow v-for="(row, index) in rows" :key="days[index]">
      <UIGridCell v-for="(cell, column) in row" :key="cell" :value="cell"
        :aria-label="taken.includes(cell) ? `${cell} 예약됨` : cell" data-ui-tabular-numeric>
        <UIBadge dot v-if="taken.includes(cell)">{{ times[column] }} 예약됨</UIBadge>
        <span v-else>{{ times[column] }}</span>
      </UIGridCell>
    </UIGridRow>
  </UIGrid>
</template>

<style scoped>
.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  min-block-size: var(--ui-control-height-small);
  padding-inline: var(--ui-space-xs);
  font-size: var(--ui-font-size-body-sm);
}
</style>
