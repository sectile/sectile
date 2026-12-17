<script setup lang="ts">
import { shallowRef } from 'vue'
import Example, { type VisibleCells } from '../sources/virtualizer-plan.vue'

const visible = shallowRef<VisibleCells>({ count: 0, first: null })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:visible="visible" />
    <template #footer>
      <!-- The plan changes on every scroll, so the result stays silent. -->
      <output aria-live="off">보이는 셀 {{ visible.count }}개, 첫 셀 {{ visible.first ?? '준비 중' }}</output>
    </template>
  </InternalExample>
</template>
