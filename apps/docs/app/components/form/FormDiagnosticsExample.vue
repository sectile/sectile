<script setup lang="ts">
import type { FormCompositionDiagnostic } from '@sectile/opus'
import { ref, shallowRef } from 'vue'
import Example from './FormDiagnosticsExampleDemo.vue'
import source from './FormDiagnosticsExampleDemo.vue?example-code&raw'

const connected = ref(true)
const diagnostics = shallowRef<readonly FormCompositionDiagnostic[]>([])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" :source="source" preview-inline-size="26rem">
    <template #header>
      <UISwitch v-model="connected" label="제목 입력 연결" size="sm" variant="outline" />
    </template>
    <Example v-model:diagnostics="diagnostics" :connected />
    <template #footer>
      <output>{{ diagnostics.length ? diagnostics.map(({ fieldID, code }) => `${fieldID}: ${code}`).join(', ') : '구성 오류 없음' }}</output>
    </template>
  </InternalExample>
</template>
