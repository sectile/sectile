<script setup lang="ts">
import Example from '../sources/data-tree-grid-group-retry.vue'

const projects = {
  product: ['접근성 검토', '검색 개선', '온보딩'],
  operations: ['백업 점검', '문의 응답'],
} as const

// 운영 부서는 처음 펼칠 때만 실패합니다.
let operationsFailed = false
async function readProjects(departmentID: string, signal: AbortSignal): Promise<readonly string[]> {
  await new Promise<void>(resolve => setTimeout(resolve, 600))
  signal.throwIfAborted()
  if (departmentID === 'operations' && !operationsFailed) {
    operationsFailed = true
    throw new Error('응답하지 않습니다.')
  }
  return projects[departmentID as keyof typeof projects] ?? []
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :read-projects="readProjects" />
  </InternalExample>
</template>
