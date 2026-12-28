<script setup lang="ts">
import type { CheckboxValue } from '@sectile/opus'
import { ref } from 'vue'
import Example from './CheckboxIndeterminateExampleDemo.vue'
import source from './CheckboxIndeterminateExampleDemo.vue?example-code&raw'

const checked = ref<CheckboxValue>('indeterminate')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <template #header>
      <UIButton variant="outline" size="sm" @click="checked = 'indeterminate'">혼합 상태로 되돌리기</UIButton>
    </template>
    <Example v-model="checked" />
  </InternalExample>
</template>
