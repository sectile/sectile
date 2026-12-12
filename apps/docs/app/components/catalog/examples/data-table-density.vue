<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-table-density.vue'

const lineOptions = [
  { value: 'rows', label: '행 사이만' },
  { value: 'columns', label: '열 사이만' },
  { value: 'grid', label: '모든 셀' },
  { value: 'none', label: '없음' },
] as const

const compact = ref(false)
const lines = ref<'rows' | 'columns' | 'grid' | 'none'>('rows')
const framed = ref(true)
const striped = ref(true)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="compact" variant="outline" size="sm" label="촘촘한 행 간격" />
      <UISwitch v-model="striped" variant="outline" size="sm" label="줄무늬" />
      <UISwitch v-model="framed" variant="outline" size="sm" label="바깥 테두리" />
      <InternalExampleControl v-slot="{ labelId }" label="구분선">
        <UISelect v-model="lines" :options="lineOptions" :aria-labelledby="labelId" size="sm" />
      </InternalExampleControl>
    </template>
    <Example :compact :lines :framed :striped />
    <template #footer>
      <output aria-live="polite">행 간격 {{ compact ? '촘촘함' : '기본' }}, 줄무늬 {{ striped ? '켬' : '끔' }}, 바깥 테두리 {{ framed ? '켬' : '끔' }}, 구분선 {{ lineOptions.find(option => option.value === lines)?.label }}</output>
    </template>
  </InternalExample>
</template>
