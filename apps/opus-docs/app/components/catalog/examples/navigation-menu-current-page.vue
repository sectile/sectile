<script setup lang="ts">
import type { NavigationMenuEntry } from "@connextable/ui"

const items: readonly NavigationMenuEntry[] = [
  { id: "home", label: "컴포넌트 목록", to: "/components" },
  {
    id: "navigation",
    label: "탐색",
    children: [
      { id: "tabs", label: "Tabs", to: "/components/tabs" },
      { id: "navigation-menu", label: "NavigationMenu", to: "/components/navigation-menu" },
      { id: "popover", label: "팝오버의 링크 그룹", to: "/components/navigation-menu#navigation-link-groups", disabled: true },
      { id: "tree", label: "TreeView", to: "/components/tree-view" },
    ],
  },
]
</script>

<template>
  <UINavigationMenu :items="items" label="탐색 컴포넌트" current="navigation-menu" />
</template>
