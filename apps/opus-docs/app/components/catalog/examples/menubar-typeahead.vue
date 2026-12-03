<script setup lang="ts">

import { defineComponentHandlers } from '@connextable/ui'
import { ref } from 'vue'

const lastAction = ref('')
const menuHandlers = defineComponentHandlers('Menubar', {
  "onInvoke:action"({ value: id }) {
    lastAction.value = id
  },
})
const items = [
  { id: 'file', parentID: null },
  { id: 'new-project', parentID: 'file' },
  { id: 'open-project', parentID: 'file' },
  { id: 'edit', parentID: null },
  { id: 'undo', parentID: 'edit' },
  { id: 'redo', parentID: 'edit' },
  { id: 'help', parentID: null },
  { id: 'shortcuts', parentID: 'help' },
]

const labels: Record<string, string> = {
  file: '파일',
  'new-project': '새 프로젝트',
  'open-project': '프로젝트 열기',
  edit: '편집',
  undo: '실행 취소',
  redo: '다시 실행',
  help: '도움말',
  shortcuts: '키보드 단축키',
}
const searchAliases: Record<string, string> = { undo: 'Undo', redo: 'Redo' }
const textValue = (id: string) => searchAliases[id] ?? labels[id] ?? id

</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIMenubar
      :items="items"
      :text-value="textValue"
      default-highlighted-value="file"
      label="팀 도구 메뉴"
      v-bind="menuHandlers"
    >
      <UIMenuItemLink value="file" as="button">파일</UIMenuItemLink>
      <UIMenuSubContent for="file">
        <UIMenuItemLink value="new-project" as="button">새 프로젝트</UIMenuItemLink>
        <UIMenuSeparator />
        <UIMenuItemLink value="open-project" as="button">프로젝트 열기</UIMenuItemLink>
      </UIMenuSubContent>
      <UIMenuItemLink value="edit" as="button">편집</UIMenuItemLink>
      <UIMenuSubContent for="edit">
        <UIMenuItemLink value="undo" as="button">실행 취소</UIMenuItemLink>
        <UIMenuItemLink value="redo" as="button">다시 실행</UIMenuItemLink>
      </UIMenuSubContent>
      <UIMenuItemLink value="help" as="button">도움말</UIMenuItemLink>
      <UIMenuSubContent for="help">
        <UIMenuItemLink value="shortcuts" as="button">키보드 단축키</UIMenuItemLink>
      </UIMenuSubContent>
    </UIMenubar>
    <template #footer>
      <output>{{ lastAction ? labels[lastAction] + ' 실행' : '명령을 선택하세요.' }}</output>
    </template>
  </PlaygroundExample>
</template>
