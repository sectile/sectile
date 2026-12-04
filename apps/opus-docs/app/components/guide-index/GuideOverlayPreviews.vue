<script setup lang="ts">
import { Copy, FilePlus, FolderOpen, FolderPlus, LayoutGrid, List, Maximize, Pencil, Save, Trash2 } from "@lucide/vue";
import type { Menu } from "@connextable/ui";

defineProps<{ slug: string }>();

const fileCommands = [
  { id: "new", parentID: null, label: "새 문서", icon: FilePlus, shortcut: "⌘ N" },
  { id: "open", parentID: null, label: "문서 열기", icon: FolderOpen, shortcut: "⌘ O" },
  { id: "save", parentID: null, label: "변경사항 저장", icon: Save, shortcut: "⌘ S", separatorBefore: true },
];
const createCommands = [
  { id: "document", parentID: null, label: "새 문서", icon: FilePlus },
  { id: "folder", parentID: null, label: "새 폴더", icon: FolderPlus },
];
const viewCommands = [
  { id: "list", parentID: null, label: "목록 보기", icon: List },
  { id: "grid", parentID: null, label: "격자 보기", icon: LayoutGrid },
  { id: "fullscreen", parentID: null, label: "전체 화면", icon: Maximize, separatorBefore: true },
];
const contextCommands = [
  { id: "rename", parentID: null, label: "이름 변경", icon: Pencil },
  { id: "duplicate", parentID: null, label: "복제", icon: Copy },
  { id: "delete", parentID: null, label: "휴지통으로 이동", icon: Trash2, separatorBefore: true },
];
const menuBarCommands = [
  { id: "file", parentID: null, label: "파일" },
  { id: "edit", parentID: null, label: "편집" },
  { id: "help", parentID: null, label: "도움말" },
  ...fileCommands.map(command => ({ ...command, parentID: "file" })),
];
type MenuItems = InstanceType<typeof Menu>["$props"]["items"];
const commandsByMenu: Readonly<Partial<Record<string, MenuItems>>> = {
  menu: viewCommands,
  "menu-button": createCommands,
  menubar: fileCommands,
  "context-menu": contextCommands,
};
</script>

<template>
  <div v-if="slug === 'dialog' || slug === 'alert-dialog'" class="guide-overlay">
    <UIDialog v-if="slug === 'dialog'" open :modal="false">
      <UIDialogContent :show-close="false" class="guide-overlay-panel">
        <UIDialogTitle>11월 정산 요약</UIDialogTitle>
        <dl class="guide-dialog-details">
          <div><dt>지급 예정일</dt><dd>12월 5일</dd></div>
          <div><dt>지급 금액</dt><dd>₩2,480,000</dd></div>
        </dl>
        <template #actions><UIButton size="sm">확인</UIButton></template>
      </UIDialogContent>
    </UIDialog>
    <UIAlertDialog v-else open>
      <UIAlertDialogContent class="guide-overlay-panel">
        <UIAlertDialogTitle>프로젝트를 삭제할까요?</UIAlertDialogTitle>
        <UIAlertDialogDescription>프로젝트와 배포 기록이 영구적으로 삭제됩니다.</UIAlertDialogDescription>
        <template #actions>
          <UIButton size="sm" variant="outline">취소</UIButton>
          <UIButton size="sm" :icon="Trash2">삭제</UIButton>
        </template>
      </UIAlertDialogContent>
    </UIAlertDialog>
  </div>
  <div v-else-if="slug === 'drawer' || slug === 'sheet'" class="guide-overlay guide-overlay-stage" :data-side="slug === 'drawer' ? 'right' : 'bottom'">
    <div class="guide-overlay-background">
      <strong>{{ slug === 'drawer' ? '배포 목록' : '문서 목록' }}</strong>
      <span>{{ slug === 'drawer' ? '프로덕션' : '팀 작업 가이드' }}</span>
      <span>{{ slug === 'drawer' ? '스테이징' : '11월 정산 보고서' }}</span>
    </div>
    <UIDrawer v-if="slug === 'drawer'" open side="right">
      <UIDrawerContent :show-close="false" class="guide-overlay-panel">
        <UIDrawerTitle>배포 필터</UIDrawerTitle>
        <div class="guide-overlay-options">
          <UICheckbox size="sm" :model-value="true" label="진행 중" />
          <UICheckbox size="sm" label="실패" />
        </div>
        <template #actions><UIButton size="sm">필터 적용</UIButton></template>
      </UIDrawerContent>
    </UIDrawer>
    <UISheet v-else open side="bottom" swipe-to-dismiss>
      <UISheetContent class="guide-overlay-panel">
        <UISheetHandle />
        <UISheetTitle>문서 정렬</UISheetTitle>
        <div class="guide-overlay-options">
          <UIButton size="sm" variant="soft">최근 수정순</UIButton>
          <UIButton size="sm" variant="ghost">이름순</UIButton>
        </div>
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

.guide-overlay :deep(.guide-overlay-panel) {
  --ui-dialog-padding: var(--ui-space-sm);

  position: relative;
  inset: auto;
  inline-size: 100%;
  max-block-size: none;
  padding: 0;
  translate: none;
}

.guide-dialog-details { display: grid; gap: var(--ui-space-xs); margin: 0; }
.guide-dialog-details > div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--ui-space-xs); }
.guide-dialog-details dt { color: var(--ui-color-text-muted); }
.guide-dialog-details dd { margin: 0; font-weight: 650; }

.guide-overlay-stage {
  display: grid;
  overflow: clip;
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-color-surface-readonly);
}

.guide-overlay-stage[data-side="right"] { grid-template-columns: minmax(0, 1fr) minmax(0, 1.75fr); }

.guide-overlay-background {
  display: grid;
  align-content: start;
  gap: var(--ui-space-xs);
  padding: var(--ui-space-sm);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.guide-overlay-background > strong { color: var(--ui-color-text); }
.guide-overlay-background > span { border-block-start: var(--ui-frame-border-width) solid var(--ui-color-divider); }
.guide-overlay-stage[data-side="bottom"] > .guide-overlay-background { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.guide-overlay-stage[data-side="bottom"] > .guide-overlay-background > strong { grid-column: 1 / -1; }
.guide-overlay-options { display: grid; gap: var(--ui-space-xs); }
.guide-overlay-options > .ui-button { justify-content: start; }

.guide-menu-preview {
  display: grid;
  gap: var(--ui-space-xs);
  inline-size: min(100%, 17rem);
  min-inline-size: 0;
}

.guide-menu-preview > :deep(.ui-menu),
.guide-menu-preview__context {
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}
</style>
