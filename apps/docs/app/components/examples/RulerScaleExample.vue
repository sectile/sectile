<script setup lang="ts">
import { computed, ref } from 'vue'
import Example, { unit } from './RulerScaleExampleDemo.vue'
import source from './RulerScaleExampleDemo.vue?example-code&raw'

const scales = [
  { value: 'from-zero', label: '0부터 100', start: 0, end: 100, reverse: false },
  { value: 'centered', label: '중앙이 0인 눈금', start: -250, end: 250, reverse: false },
  { value: 'reversed', label: '반대쪽 끝이 0인 눈금', start: 0, end: 315, reverse: true },
] as const

const selected = ref<string | null>('from-zero')

const direction = ref<string | null>('horizontal')

const fixedSpacing = ref(false)

const scale = computed(() => scales.find(({ value }) => value === selected.value) ?? scales[0])

const orientation = computed(() => direction.value === 'vertical' ? 'vertical' : 'horizontal')

const step = computed(() => fixedSpacing.value ? (scale.value.end - scale.value.start) / 20 : undefined)

const orientations = [
  { value: 'horizontal', label: '가로' },
  { value: 'vertical', label: '세로' },
] as const

const narrow = ref(false)
</script>

<template>
  <InternalExample id="ruler-scale" title="한 축의 범위와 눈금 간격 바꾸기" wide
    :preview-inline-size="narrow && orientation === 'horizontal' ? '12rem' : undefined" description="가로 눈금에서 영역을 좁혀 보세요. `step`을 생략하면 눈금 간격도 바뀝니다. 숫자 라벨은 눈금 사이의 공간에 맞춰 표시합니다." :source="source">
    <template #header>
      <UISelect v-model="selected" label="좌표 범위" :options="scales" size="sm" :clearable="false" />
      <UISelect v-model="direction" label="눈금 방향" :options="orientations" size="sm" :clearable="false" />
      <UISwitch v-model="narrow" label="좁은 영역" size="sm" variant="outline" :disabled="orientation === 'vertical'" />
      <UISwitch v-model="fixedSpacing" label="간격 고정" size="sm" variant="outline" />
    </template>
    <Example :start="scale.start" :end="scale.end" :reverse="scale.reverse" :step :orientation />
    <template #footer>
      <output>{{ scale.start }}–{{ scale.end }}, {{ step ? `간격 ${step}` : "자동 간격" }} ({{ unit }})</output>
    </template>
  </InternalExample>
</template>
