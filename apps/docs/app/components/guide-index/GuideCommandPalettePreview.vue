<script setup lang="ts">
import { FileText, FolderOpen, History } from '@lucide/vue'
import type { CommandPaletteGroup, CommandPaletteItem } from '@sectile/opus'

const groups: readonly CommandPaletteGroup<CommandPaletteItem>[] = [{
  id: 'documents',
  label: '빠른 명령',
  items: [
    { id: 'open', label: '프로젝트 열기', icon: FolderOpen },
    { id: 'draft', label: '새 문서 만들기', icon: FileText },
    { id: 'history', label: '최근 변경 보기', icon: History },
  ],
}]
</script>

<template>
  <div class="guide-command-palette">
    <UICommandPalette :groups="groups" size="sm" label="명령 검색" placeholder="명령 또는 문서 검색" />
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
  padding: var(--opus-space-xs);
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-surface);
  box-shadow: var(--opus-shadow-elevated);
}

.guide-command-palette__keys {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--opus-space-xs) var(--opus-space-md);
  margin-block-start: var(--opus-space-xs);
  padding: var(--opus-space-2xs) var(--opus-space-xs) 0;
  border-block-start: var(--opus-frame-border-width) solid var(--opus-color-divider);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}

.guide-command-palette__keys kbd {
  padding-inline: var(--opus-space-2xs);
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-radius-xs);
  background: var(--opus-color-surface-muted);
  font: inherit;
}
</style>
