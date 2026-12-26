<script setup lang="ts">
import type { CanvasViewportView } from '@sectile/opus'
import { ref } from 'vue'
import Example from './CanvasViewportExampleDemo.vue'
import source from './CanvasViewportExampleDemo.vue?example-code&raw'

const view = ref<CanvasViewportView | null>(null)

const rulersVisible = ref(true)

const grid = ref(true)

const upward = ref(false)
</script>

<template>
  <InternalExample id="canvas-viewport-navigation" title="작업물과 눈금을 함께 이동하고 확대하기" description="작업물을 끌어서 이동하고 확대 또는 축소 버튼으로 배율을 바꿉니다. 작업 영역에 포커스가 있으면 방향키로 이동하고 Home 키로 다시 맞출 수 있습니다." :source="source">
    <template #header>
      <UISwitch v-model="rulersVisible" label="눈금자 표시" size="sm" variant="outline" />
      <UISwitch v-model="grid" label="격자 표시" size="sm" variant="outline" />
      <UISwitch v-model="upward" label="세로는 아래에서 위로" size="sm" variant="outline" />
    </template>
    <Example :rulers-visible :grid :upward v-model:view="view" />
    <template #footer>
      <output>작업물 이동 X {{ Math.round(view?.x ?? 0) }} mm, Y {{ Math.round(view?.y ?? 0) }} mm</output>
    </template>
  </InternalExample>
</template>
