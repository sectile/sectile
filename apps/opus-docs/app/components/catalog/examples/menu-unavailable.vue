<script setup lang="ts">

import { defineComponentHandlers } from '@connextable/ui'
import { ref } from 'vue'

const lastAction = ref('')
const menuHandlers = defineComponentHandlers('Menu', {
  "onInvoke:action"({ value: id }) {
    lastAction.value = id
  },
})
const labels: Record<string, string> = {
  'new-project': '새 프로젝트',
  'open-project': '프로젝트 열기',
  'save-project': '프로젝트 저장',
}
const items = [
  { id: 'new-project', parentID: null },
  { id: 'open-project', parentID: null },
  { id: 'save-project', parentID: null },
]

</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIMenu :disabled-items="['save-project']" :items="items" v-bind="menuHandlers">
      <UIMenuItem value="new-project">새 프로젝트 <kbd>⌘N</kbd></UIMenuItem>
      <UIMenuItem value="open-project">프로젝트 열기 <kbd>⌘O</kbd></UIMenuItem>
      <UIMenuSeparator />
      <UIMenuItem value="save-project">프로젝트 저장 <kbd>⌘S</kbd></UIMenuItem>
    </UIMenu>
    <template #footer>
      <output>{{ lastAction ? `${labels[lastAction]} 실행` : "" }}</output>
    </template>
  </PlaygroundExample>
</template>
