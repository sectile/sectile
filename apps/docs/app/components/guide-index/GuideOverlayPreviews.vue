<script setup lang="ts">
import { Star } from '@lucide/vue'
import type { Menu } from '@sectile/opus'

defineProps<{ slug: string }>()

// Each thumbnail shows the open state of its page's representative example with the same text and actions.
const titleCommands = [
  { id: 'uppercase', parentID: null, label: '대문자로 바꾸기' },
  { id: 'lowercase', parentID: null, label: '소문자로 바꾸기' },
  { id: 'reset', parentID: null, label: '원래 제목으로 되돌리기' },
]
const createCommands = [
  { id: 'new-file', parentID: null, label: '새 파일' },
  { id: 'new-folder', parentID: null, label: '새 폴더' },
]
const draftCommands = [
  { id: 'new', parentID: null, label: '새 초안' },
  { id: 'save', parentID: null, label: '초안 저장' },
]
const contextCommands = [
  { id: 'mark', parentID: null, label: '표시 추가', icon: Star },
]
const menuBarCommands = [
  { id: 'file', parentID: null, label: '파일' },
  { id: 'edit', parentID: null, label: '편집' },
  ...draftCommands.map(command => ({ ...command, parentID: 'file' })),
]
type MenuItems = InstanceType<typeof Menu>['$props']['items']
const commandsByMenu: Readonly<Partial<Record<string, MenuItems>>> = {
  menu: titleCommands,
  'menu-button': createCommands,
  menubar: draftCommands,
  'context-menu': contextCommands,
}
const menuLabels: Readonly<Partial<Record<string, string>>> = {
  menu: '문서 제목 바꾸기',
  'menu-button': '만들기',
  menubar: '파일',
  'context-menu': '3월 독서 모임 발제문 메뉴',
}
</script>

<template>
  <div v-if="slug === 'dialog' || slug === 'alert-dialog' || slug === 'confirm-provider'" class="guide-overlay">
    <UIDialog v-if="slug === 'dialog'" default-open :modal="false">
      <UIDialogContent class="guide-overlay__panel">
        <UIDialogTitle>대화상자</UIDialogTitle>
        <UIDialogDescription>대화상자가 열려 있는 동안 배경 화면은 조작할 수 없습니다.</UIDialogDescription>
        <WireframePlaceholder class="guide-overlay__body" block size="sm" />
      </UIDialogContent>
    </UIDialog>
    <UIAlertDialog v-else-if="slug === 'alert-dialog'" default-open>
      <UIAlertDialogContent class="guide-overlay__panel">
        <UIAlertDialogTitle>횟수를 늘릴까요?</UIAlertDialogTitle>
        <UIAlertDialogDescription>확인하면 횟수가 1 늘어납니다.</UIAlertDialogDescription>
        <template #actions>
          <UIButton size="sm" variant="outline">취소</UIButton>
          <UIButton size="sm">확인</UIButton>
        </template>
      </UIAlertDialogContent>
    </UIAlertDialog>
    <UIAlertDialog v-else default-open>
      <UIAlertDialogContent class="guide-overlay__panel">
        <UIAlertDialogTitle>임시 저장 글을 삭제할까요?</UIAlertDialogTitle>
        <UIAlertDialogDescription>"봄맞이 제주 동쪽 여행 코스" 글이 임시 저장 목록에서 사라집니다.</UIAlertDialogDescription>
        <template #actions>
          <UIButton size="sm" variant="outline">취소</UIButton>
          <UIButton size="sm">삭제 확정</UIButton>
        </template>
      </UIAlertDialogContent>
    </UIAlertDialog>
  </div>
  <div v-else-if="slug === 'drawer' || slug === 'sheet'" class="guide-overlay guide-overlay-stage" :data-side="slug === 'drawer' ? 'right' : 'bottom'">
    <div class="guide-overlay-background">
      <WireframePlaceholder />
      <WireframePlaceholder class="guide-overlay-background__short" />
    </div>
    <UIDrawer v-if="slug === 'drawer'" default-open side="right">
      <UIDrawerContent class="guide-overlay__panel">
        <UIDrawerTitle>오른쪽 드로어</UIDrawerTitle>
        <UIDrawerDescription>본문과 하단 동작을 함께 배치할 수 있습니다.</UIDrawerDescription>
        <WireframePlaceholder class="guide-overlay__body" block size="sm" />
        <template #footer-leading><WireframePlaceholder class="guide-overlay__note" /></template>
        <template #actions><UIButton size="sm" variant="outline">닫기</UIButton></template>
      </UIDrawerContent>
    </UIDrawer>
    <UISheet v-else default-open side="bottom">
      <UISheetContent class="guide-overlay__panel">
        <UISheetTitle>하단 시트</UISheetTitle>
        <WireframePlaceholder class="guide-overlay__body" block size="sm" />
        <template #actions><UIButton size="sm" variant="outline">닫기</UIButton></template>
      </UISheetContent>
    </UISheet>
  </div>
  <div v-else class="guide-menu-preview">
    <UIMenubar v-if="slug === 'menubar'" :items="menuBarCommands" label="초안 편집 메뉴" />
    <span v-else-if="slug === 'context-menu'" class="guide-menu-preview__context">3월 독서 모임 발제문</span>
    <UIButton v-else-if="slug === 'menu-button'" size="sm" variant="outline">만들기</UIButton>
    <UIMenu :items="commandsByMenu[slug] ?? []" :label="menuLabels[slug] ?? '메뉴 명령'" />
  </div>
</template>

<style scoped>
.guide-overlay {
  inline-size: min(100%, 24rem);
  min-inline-size: 0;
}

/* The thumbnail shows the open panel in place of its fixed overlay position. */
.guide-overlay :deep(.guide-overlay__panel) {
  position: relative;
  inset: auto;
  inline-size: 100%;
  translate: none;
}

.guide-overlay__body {
  --wireframe-inline-size: 100%;
}

.guide-overlay__note {
  --wireframe-inline-size: 5rem;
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

.guide-overlay-background__short {
  --wireframe-inline-size: 75%;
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
  padding: var(--opus-space-sm) var(--opus-space-md);
  border: var(--opus-frame-border-width) solid var(--opus-color-border);
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-surface);
}
</style>
