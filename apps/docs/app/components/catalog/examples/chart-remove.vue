<script setup lang="ts">
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 문서 앱은 차트 시각을 한국 시간으로 표시하므로 상태 문구도 같은 시간대로 맞춥니다.
const start = Date.UTC(2026, 7, 12, 5)
const interval = 10 * 60_000
const visible = 12
const clock = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })

// 네 번에 한 번꼴로 수집 오류가 난 관측이 튀는 값으로 들어옵니다.
const faulty = (index: number) => index % 4 === 2
function requests(index: number) {
  return faulty(index) ? 97 : Math.round(48 + 16 * Math.sin(index / 3) + 9 * Math.sin(index * 1.3))
}

const last = computed(() => 5 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
const series = computed(() => ({
  label: '요청 건수',
  // 오류가 확인되면 다음 집계부터 그 관측을 뺍니다. 선은 빠진 시각을 건너뜁니다.
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => first.value + offset)
    .filter(index => !faulty(index) || index === last.value)
    .map(index => ({ id: index, time: start + index * interval, requests: requests(index) })),
  x: { field: 'time', scale: 'temporal', domain: {
    kind: 'temporal', minimum: start + first.value * interval, maximum: start + (first.value + visible - 1) * interval,
  } },
  y: { field: 'requests', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 100 } },
} as const))

watchEffect(() => {
  const time = clock.format(start + last.value * interval)
  label.value = faulty(last.value) ? `${time} 관측에서 수집 오류 감지`
    : faulty(last.value - 1) ? `${clock.format(start + (last.value - 1) * interval)} 오류 관측 제외, ${time} 관측 추가`
      : `${time} 관측 추가`
})
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '수집 오류를 제외한 요청 건수' }" :series :animate="{ update: true }" />
</template>
