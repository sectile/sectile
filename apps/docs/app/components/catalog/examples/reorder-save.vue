<script setup lang="ts">
import { computed, ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from '../sources/reorder-save.vue'

const state = ref<'ready' | 'saving' | 'failed' | 'saved'>('ready')

// The preview harness owns the latency and the failure; the first save fails once so the restore shows.
const harness = createInternalPreviewHarness<readonly string[], void>(() => undefined, { settings: { delayMs: 1000 } })
harness.failNext()

const saveOrder = (order: readonly string[]) => harness.read(order)

const messages = {
  ready: '',
  saving: '변경한 순서를 저장하는 중입니다.',
  failed: '저장에 실패해 이전 순서로 되돌렸습니다. 다시 옮겨 보세요.',
  saved: '변경한 순서를 저장했습니다.',
}

const status = computed(() => messages[state.value])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:state="state" :save-order="saveOrder" />
    <template #footer>
      <output :data-failed="state === 'failed' || undefined">{{ status }}</output>
    </template>
  </InternalExample>
</template>
