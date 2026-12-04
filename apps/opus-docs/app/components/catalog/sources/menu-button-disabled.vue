<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const entries = ref(['회의 자료'])

const menuHandlers = defineComponentHandlers('MenuButton', {
  "invoke"({ value: id }) {
    if (id === 'import') return
    const kind = id === 'new-file' ? '파일' : '폴더'
    entries.value.push(`새 ${kind} ${entries.value.length}`)
  },
})

const items = [
  { id: 'new-file', parentID: null },
  { id: 'new-folder', parentID: null },
  { id: 'import', parentID: null },
]
</script>

<template>
  <div class="entry-list">
    <UIMenuButton :disabled-items="['import']" :items="items" v-bind="menuHandlers">
      <UIMenuButtonTrigger>만들기</UIMenuButtonTrigger>
      <UIMenuButtonContent>
        <UIMenuItem value="new-file">새 파일</UIMenuItem>
        <UIMenuItem value="new-folder">새 폴더</UIMenuItem>
        <UIMenuSeparator />
        <UIMenuItem value="import">가져오기…</UIMenuItem>
      </UIMenuButtonContent>
    </UIMenuButton>
    <ul aria-label="폴더 내용"><li v-for="entry in entries" :key="entry">{{ entry }}</li></ul>
  </div>
</template>

<style scoped>
.entry-list { inline-size: min(100%, 18rem); }
.entry-list ul { margin-block-start: var(--ui-space-sm); }
</style>
