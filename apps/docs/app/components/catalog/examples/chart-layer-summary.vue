<script setup lang="ts">
import { computed, ref } from 'vue'
import Example, { current, referenceWeeks } from '../sources/chart-layer-summary.vue'

const selected = ref<string | null>('previous')
const references = Object.entries(referenceWeeks)
const options = references.map(([value, { label }]) => ({ value, label }))

const reference = computed(() => references.find(([value]) => value === selected.value)?.[1] ?? referenceWeeks.previous)
const currentTotal = current.reduce((sum, row) => sum + row.count, 0)
const referenceTotal = computed(() => reference.value.data.reduce((sum, row) => sum + row.count, 0))
const signed = new Intl.NumberFormat('ko-KR', { signDisplay: 'exceptZero' })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelID }" label="비교 주차">
        <UISelect v-model="selected" size="sm" :aria-labelledby="labelID" :options />
      </InternalExampleControl>
    </template>
    <Example :reference />
    <template #footer>
      <output>
        주간 합계 이번 주 {{ currentTotal }}건, {{ reference.label }} {{ referenceTotal }}건
        (차이 {{ signed.format(currentTotal - referenceTotal) }}건)
      </output>
    </template>
  </InternalExample>
</template>
