<script setup lang="ts">
import { FileText, FolderOpen, History } from "@lucide/vue";
import type { CommandPaletteGroup, CommandPaletteItem } from "@connextable/ui";

const groups: readonly CommandPaletteGroup<CommandPaletteItem>[] = [{
  id: "documents",
  label: "빠른 명령",
  items: [
    { id: "open", label: "프로젝트 열기", icon: FolderOpen },
    { id: "draft", label: "새 문서 만들기", icon: FileText },
    { id: "history", label: "최근 변경 보기", icon: History },
  ],
}];
</script>

<template>
  <div class="guide-command-palette">
    <UICommandPalette :groups="groups" label="명령 검색" placeholder="명령 또는 문서 검색" />
    <div class="guide-command-palette__keys">
      <span><kbd>↑</kbd> <kbd>↓</kbd> 이동</span>
      <span><kbd>Enter</kbd> 실행</span>
    </div>
  </div>
</template>

<style scoped>
.guide-command-palette {
  box-sizing: border-box;
  inline-size: min(100%, 24rem);
  min-inline-size: 0;
  padding: var(--ui-space-xs);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-color-surface);
  box-shadow: var(--ui-shadow-elevated);
}

.guide-command-palette :deep(.ui-command-palette) { gap: var(--ui-space-xs); }
.guide-command-palette :deep(.ui-command-palette__viewport) { min-block-size: 0; }
.guide-command-palette :deep(.ui-input) { --ui-control-size-height: var(--ui-control-height-small); }
.guide-command-palette :deep(.ui-command-palette__label) { padding-block: 0; }
.guide-command-palette :deep(.ui-command-palette__option) {
  min-block-size: var(--ui-control-height-small);
  padding-block: var(--ui-space-2xs);
}
.guide-command-palette :deep(.ui-command-palette__icon) { inline-size: 1.6rem; }

.guide-command-palette__keys {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--ui-space-xs) var(--ui-space-md);
  margin-block-start: var(--ui-space-xs);
  padding: var(--ui-space-2xs) var(--ui-space-xs) 0;
  border-block-start: var(--ui-frame-border-width) solid var(--ui-color-divider);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}

.guide-command-palette__keys kbd {
  padding-inline: var(--ui-space-2xs);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-xs);
  background: var(--ui-color-surface-muted);
  font: inherit;
}
</style>
