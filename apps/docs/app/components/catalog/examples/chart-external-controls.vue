<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/chart-external-controls.vue'

const visibleDates = ref<{ minimum: number; maximum: number }>()

const formatDate = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'UTC' })

defineOptions({ inheritAttrs: false })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:visible-dates="visibleDates" />
    <template #footer>
      <output>
        표시 범위 {{ visibleDates ? formatDate.formatRange(visibleDates.minimum, visibleDates.maximum) : '전체' }}
      </output>
    </template>
  </InternalExample>
</template>
