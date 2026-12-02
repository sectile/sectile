<script setup lang="ts">
import type { NavigationMenuEntry } from "@connextable/ui"
import { BookOpen, Compass, LayoutGrid, Palette } from "@lucide/vue"

const items: readonly NavigationMenuEntry[] = [
  { id: "start", label: "시작하기", to: "/installation" },
  {
    id: "system",
    label: "디자인 시스템",
    icon: Palette,
    children: [
      { id: "system-overview", label: "디자인 시스템 개요", to: "/design-system", description: "스타일과 구성 원칙" },
      { id: "events", label: "컴포넌트 이벤트", to: "/design-system/component-events", description: "타입이 연결된 이벤트 핸들러" },
    ],
  },
  {
    id: "components",
    label: "컴포넌트",
    icon: LayoutGrid,
    children: [
      {
        id: "navigation",
        label: "탐색",
        icon: Compass,
        children: [
          { id: "navigation-menu", label: "NavigationMenu", to: "/components/navigation-menu" },
          { id: "tree", label: "TreeView", to: "/components/tree-view" },
          { id: "tabs", label: "Tabs", to: "/components/tabs" },
        ],
      },
      {
        id: "overlay",
        label: "오버레이",
        children: [
          { id: "dialog", label: "Dialog", to: "/components/dialog", description: "작업을 위한 대화상자" },
          { id: "drawer", label: "Drawer", to: "/components/drawer", description: "화면 가장자리에서 여는 패널" },
        ],
      },
      { id: "all-components", label: "전체 컴포넌트", to: "/components" },
    ],
  },
  { id: "showcase", label: "쇼케이스", to: "/showcase" },
  { id: "api", label: "API", to: "/api" },
]
</script>

<template>
  <header class="example-site-header">
    <strong class="example-site-header__brand"><BookOpen :size="18" aria-hidden="true" /> Connextable UI</strong>
    <UINavigationMenu :items="items" label="사이트 탐색" current="navigation-menu" />
  </header>
</template>

<style scoped>
.example-site-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-xs) var(--ui-space-lg);
  padding: var(--ui-space-xs) var(--ui-space-md);
  border: var(--ui-frame-border-width) solid var(--ui-color-border);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}

.example-site-header__brand {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-sm);
  padding-block: var(--ui-space-sm);
  white-space: nowrap;
}
</style>
