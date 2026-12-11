<script setup lang="ts">
import { useTemporalDisplay, useTemporalReferenceDate } from '@sectile/opus'
import { defineComponent, h } from 'vue'

const ReferenceDate = defineComponent({
  setup() {
    const reference = useTemporalReferenceDate()
    const display = useTemporalDisplay()
    return () => h('span', display.date(reference.value))
  },
})

const instant = Date.UTC(2026, 7, 22, 2)
</script>

<template>
  <dl class="reference-dates">
    <div v-for="city in [
      { name: '서울', timeZone: 'Asia/Seoul' },
      { name: '뉴욕', timeZone: 'America/New_York' },
    ]" :key="city.timeZone">
      <dt>{{ city.name }}</dt>
      <dd>
        <UITemporalProvider :reference-instant="instant" :formatting="{ locale: 'ko-KR', timeZone: city.timeZone }">
          <ReferenceDate />
        </UITemporalProvider>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
.reference-dates {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--opus-space-md);
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.reference-dates > div {
  display: grid;
  gap: var(--opus-space-xs);
  min-inline-size: 8rem;
  padding: var(--opus-space-sm) var(--opus-space-md);
  border-inline-start: 1px solid var(--opus-color-divider);
}

.reference-dates dt {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}

.reference-dates dd {
  margin: 0;
  font-weight: 600;
}
</style>
