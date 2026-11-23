<script setup lang="ts">
import { UIMenu, UIMenuItem, UIMenuSeparator } from "@connextable/ui";
import { Copy, Download, Pencil } from "@lucide/vue";

const commands = [
  { id: "rename", parentID: null },
  { id: "copy", parentID: null },
  { id: "download", parentID: null },
];
</script>

<template>
  <UIMenu :items="commands" label="문서 작업">
    <UIMenuItem value="rename" :icon="Pencil">이름 바꾸기</UIMenuItem>
    <UIMenuItem value="copy" :icon="Copy">복제</UIMenuItem>
    <UIMenuSeparator />
    <UIMenuItem value="download" :icon="Download">다운로드</UIMenuItem>
  </UIMenu>
</template>
