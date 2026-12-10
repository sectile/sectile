<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem } from "@connextable/ui";
import { Search } from "@lucide/vue";
import { useTemplateRef } from "vue";

const selected = defineModel<string>("selected", { default: "선택한 명령 없음" });
const launcher = useTemplateRef<HTMLDivElement>("launcher");

const groups: readonly CommandPaletteGroup<CommandPaletteItem>[] = [
  {
    id: "view", label: "보기", items: [
      { id: "zoom-in", label: "확대" },
      { id: "zoom-out", label: "축소" },
      { id: "zoom-reset", label: "기본 배율" },
    ],
  },
];
</script>

<template>
  <div ref="launcher">
    <UICommandPalette mode="dialog" :shortcut-target="launcher" :groups="groups" label="명령 이름 검색"
      @select="({ value }) => selected = value.label">
      <template #trigger>
        <UIButton variant="outline" :icon="Search" aria-keyshortcuts="Control+K Meta+K">
          명령 검색 <kbd aria-hidden="true">⌘/Ctrl K</kbd>
        </UIButton>
      </template>
    </UICommandPalette>
  </div>
</template>
