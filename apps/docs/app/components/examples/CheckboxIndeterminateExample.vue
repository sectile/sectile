<script setup lang="ts">
import { ref } from 'vue'
import Example from './CheckboxIndeterminateExampleDemo.vue'
import source from './CheckboxIndeterminateExampleDemo.vue?example-code&raw'

const checked = ref<boolean | 'indeterminate'>('indeterminate')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" :source="source">
    <template #header>
      <UIButton variant="outline" size="sm" @click="checked = 'indeterminate'">혼합 상태로 되돌리기</UIButton>
    </template>
    <Example v-model="checked" />
  </InternalExample>
</template>
