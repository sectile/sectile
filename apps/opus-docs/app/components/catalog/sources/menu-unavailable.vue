<script lang="ts">
import { defineComponentHandlers } from "@connextable/ui";

export const original = 'Design system release';
</script>

<script setup lang="ts">
const title = defineModel<string>("title", { default: original });

const menuHandlers = defineComponentHandlers('Menu', {
  "invoke"({ value: id }) {
    if (id === 'uppercase') title.value = original.toUpperCase()
    if (id === 'reset') title.value = original
  },
})

const items = [
  { id: 'uppercase', parentID: null },
  { id: 'reset', parentID: null },
  { id: 'save-project', parentID: null },
]
</script>

<template>
  <UIMenu :disabled-items="['save-project']" :items="items" label="제목 변경 미리보기" v-bind="menuHandlers">
    <UIMenuItem value="uppercase">대문자로 바꾸기</UIMenuItem>
    <UIMenuItem value="reset">원래 제목으로 되돌리기</UIMenuItem>
    <UIMenuSeparator />
    <UIMenuItem value="save-project">변경 저장</UIMenuItem>
  </UIMenu>
</template>
