<script setup lang="ts">
import { useTemporalFormatter } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const start = Date.UTC(2026, 7, 12, 5)
const interval = 10 * 60_000
const visible = 12
// Show times in the zone the chart axis uses: the app's temporal provider, or UTC without one.
const temporal = useTemporalFormatter()
const clock = computed(() => new Intl.DateTimeFormat('ko-KR', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: temporal.value?.timeZone ?? 'UTC',
}))

// About one in four observations arrives as a spike caused by a collection error.
const faulty = (index: number) => index % 4 === 2
function requests(index: number) {
  return faulty(index) ? 97 : Math.round(48 + 16 * Math.sin(index / 3) + 9 * Math.sin(index * 1.3))
}

const last = computed(() => 5 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
const series = computed(() => ({
  label: '요청 건수',
  // Once confirmed, a faulty observation is dropped from the next count; the line skips the missing time.
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => first.value + offset)
    .filter(index => !faulty(index) || index === last.value)
    .map(index => ({ id: index, time: start + index * interval, requests: requests(index) })),
  x: { field: 'time', scale: 'temporal', domain: {
    kind: 'temporal', minimum: start + first.value * interval, maximum: start + (first.value + visible - 1) * interval,
  } },
  y: { field: 'requests', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 100 } },
} as const))

watchEffect(() => {
  const time = clock.value.format(start + last.value * interval)
  label.value = faulty(last.value) ? `${time} 관측에서 수집 오류 감지`
    : faulty(last.value - 1) ? `${clock.value.format(start + (last.value - 1) * interval)} 오류 관측 제외, ${time} 관측 추가`
      : `${time} 관측 추가`
})
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '수집 오류를 제외한 요청 건수' }" :series :animate="{ update: true }" />
</template>
