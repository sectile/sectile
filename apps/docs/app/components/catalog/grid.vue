<script setup lang="ts">

const times = ['09:00', '10:30', '13:00', '14:30']
const days = ['월요일', '화요일', '수요일']
const rows = days.map(day => times.map(time => `${day} ${time}`))
</script>

<template>
  <div class="example-surface">
    <div class="example-surface__bar"><strong>요일별 예약 시간</strong></div>
    <UIGrid :rows="rows" label="요일별 예약 시간" data-opus-tabular-striped>
      <UIGridRow v-for="row in rows" :key="row[0]">
        <UIGridCell v-for="cell in row" :key="cell" :value="cell" :aria-label="cell" data-opus-tabular-numeric>
          {{ cell }}
        </UIGridCell>
      </UIGridRow>
    </UIGrid>
  </div>
</template>

<style scoped>
.example-surface {
  --example-surface-padding: var(--opus-space-sm);
  --example-surface-radius: var(--opus-radius-lg);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--opus-color-surface-readonly);
}

.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm) var(--opus-space-md);
  min-block-size: var(--opus-control-height-small);
  padding-inline: var(--opus-space-xs);
  font-size: var(--opus-font-size-body-sm);
}
</style>
