<script setup lang="ts">
import { useShortcuts, type CommandPaletteGroup, type CommandPaletteItem } from "@connextable/ui";
import { Search } from "@lucide/vue";
import { ref, useTemplateRef, watch } from "vue";

const selected = defineModel<string>("selected", { default: "선택한 명령 없음" });
const open = ref(false);
const query = ref("");
const launcher = useTemplateRef<HTMLDivElement>("launcher");
const field = useTemplateRef<HTMLDivElement>("field");

const groups: readonly CommandPaletteGroup<CommandPaletteItem>[] = [
  {
    id: "view", label: "보기", items: [
      { id: "zoom-in", label: "확대" },
      { id: "zoom-out", label: "축소" },
      { id: "zoom-reset", label: "기본 배율" },
    ],
  },
];

useShortcuts({ "Mod+K": () => { open.value = true; } }, { target: launcher });

watch(open, visible => { if (visible) query.value = ""; });

function select(label: string) {
  selected.value = label;
  open.value = false;
}
</script>

<template>
  <div ref="launcher">
    <UIDialog v-model:open="open" title="명령 검색"
      :initial-focus="field?.querySelector('input') ?? undefined">
      <template #trigger>
        <UIButton variant="outline" :icon="Search" aria-keyshortcuts="Control+K Meta+K">
          명령 검색 <kbd aria-hidden="true">⌘/Ctrl K</kbd>
        </UIButton>
      </template>
      <template #body>
        <div ref="field">
          <UICommandPalette v-model="query" :groups="groups" :active="open" label="명령 이름 검색"
            @select="({ value }) => select(value.label)" />
        </div>
      </template>
    </UIDialog>
  </div>
</template>
