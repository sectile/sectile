<script setup lang="ts">
import { Copy, FilePlus, FolderOpen, FolderPlus, LayoutGrid, List, Maximize, Pencil, Save, Trash2 } from '@lucide/vue'
import type { Menu } from '@sectile/opus'

defineProps<{ slug: string }>()

const panelPlacement = { position: 'relative', inset: 'auto', inlineSize: '100%', translate: 'none' } as const
const fileCommands = [
  { id: 'new', parentID: null, label: '새 문서', icon: FilePlus, shortcut: '⌘ N' },
  { id: 'open', parentID: null, label: '문서 열기', icon: FolderOpen, shortcut: '⌘ O' },
  { id: 'save', parentID: null, label: '변경사항 저장', icon: Save, shortcut: '⌘ S', separatorBefore: true },
]
const createCommands = [
  { id: 'document', parentID: null, label: '새 문서', icon: FilePlus },
  { id: 'folder', parentID: null, label: '새 폴더', icon: FolderPlus },
]
const viewCommands = [
  { id: 'list', parentID: null, label: '목록 보기', icon: List },
  { id: 'grid', parentID: null, label: '격자 보기', icon: LayoutGrid },
  { id: 'fullscreen', parentID: null, label: '전체 화면', icon: Maximize, separatorBefore: true },
]
const contextCommands = [
  { id: 'rename', parentID: null, label: '이름 변경', icon: Pencil },
  { id: 'duplicate', parentID: null, label: '복제', icon: Copy },
  { id: 'delete', parentID: null, label: '휴지통으로 이동', icon: Trash2, separatorBefore: true },
]
const menuBarCommands = [
  { id: 'file', parentID: null, label: '파일' },
  { id: 'edit', parentID: null, label: '편집' },
  { id: 'help', parentID: null, label: '도움말' },
  ...fileCommands.map(command => ({ ...command, parentID: 'file' })),
]
type MenuItems = InstanceType<typeof Menu>['$props']['items']
const commandsByMenu: Readonly<Partial<Record<string, MenuItems>>> = {
  menu: viewCommands,
  'menu-button': createCommands,
  menubar: fileCommands,
  'context-menu': contextCommands,
}
</script>

<template>
  <div v-if="slug === 'dialog' || slug === 'alert-dialog' || slug === 'confirm-provider'" class="guide-overlay">
    <UIDialog v-if="slug === 'dialog'" open :modal="false">
      <UIDialogContent :show-close="false" :style="panelPlacement">
        <UIDialogTitle>대화상자</UIDialogTitle>
        <WireframePlaceholder block size="sm" style="--wireframe-inline-size: 100%" />
        <template #actions><UIButton size="sm">닫기</UIButton></template>
      </UIDialogContent>
    </UIDialog>
    <UIAlertDialog v-else open>
      <UIAlertDialogContent :style="panelPlacement">
        <UIAlertDialogTitle>{{ slug === 'confirm-provider' ? '첫 번째 항목을 삭제할까요?' : '프로젝트를 삭제할까요?' }}</UIAlertDialogTitle>
        <UIAlertDialogDescription>{{ slug === 'confirm-provider' ? '확인하면 선택한 항목이 목록에서 제거됩니다.' : '프로젝트와 배포 기록이 영구적으로 삭제됩니다.' }}</UIAlertDialogDescription>
        <template #actions>
          <UIButton size="sm" variant="outline">취소</UIButton>
          <UIButton size="sm" :icon="Trash2">{{ slug === 'confirm-provider' ? '삭제 확정' : '삭제' }}</UIButton>
        </template>
      </UIAlertDialogContent>
    </UIAlertDialog>
  </div>
  <div v-else-if="slug === 'drawer' || slug === 'sheet'" class="guide-overlay guide-overlay-stage" :data-side="slug === 'drawer' ? 'right' : 'bottom'">
    <div class="guide-overlay-background">
      <WireframePlaceholder />
      <WireframePlaceholder style="--wireframe-inline-size: 75%" />
    </div>
    <UIDrawer v-if="slug === 'drawer'" open side="right">
      <UIDrawerContent :show-close="false" :style="panelPlacement">
        <UIDrawerTitle>드로어</UIDrawerTitle>
        <WireframePlaceholder block size="sm" style="--wireframe-inline-size: 100%" />
        <template #actions><UIButton size="sm">닫기</UIButton></template>
      </UIDrawerContent>
    </UIDrawer>
    <UISheet v-else open side="bottom" swipe-to-dismiss>
      <UISheetContent :style="panelPlacement">
        <UISheetHandle />
        <UISheetTitle>시트</UISheetTitle>
        <WireframePlaceholder block size="sm" style="--wireframe-inline-size: 100%" />
      </UISheetContent>
    </UISheet>
  </div>
  <div v-else class="guide-menu-preview">
    <UIMenubar v-if="slug === 'menubar'" :items="menuBarCommands" label="앱 메뉴" />
    <span v-else-if="slug === 'context-menu'" class="guide-menu-preview__context">11월 정산 보고서.csv</span>
    <UIButton v-else-if="slug === 'menu-button'" size="sm" variant="outline" :icon="FilePlus">만들기</UIButton>
    <UIMenu :items="commandsByMenu[slug] ?? []" label="메뉴 명령" />
  </div>
</template>

<style scoped>
.guide-overlay {
  inline-size: min(100%, 24rem);
  min-inline-size: 0;
}

.guide-overlay-stage {
  display: grid;
  overflow: clip;
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-surface-readonly);
}

.guide-overlay-stage[data-side="right"] { grid-template-columns: minmax(0, 1fr) minmax(0, 1.75fr); }

.guide-overlay-background {
  display: grid;
  align-content: start;
  gap: var(--opus-space-xs);
  padding: var(--opus-space-sm);
}

.guide-overlay-stage[data-side="bottom"] > .guide-overlay-background { grid-template-columns: repeat(2, minmax(0, 1fr)); }

.guide-menu-preview {
  display: grid;
  gap: var(--opus-space-xs);
  inline-size: fit-content;
  max-inline-size: min(100%, 17rem);
  min-inline-size: 0;
}

.guide-menu-preview__context {
  inline-size: 100%;
  box-sizing: border-box;
  padding: var(--opus-space-xs) var(--opus-space-sm);
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface);
}
</style>
