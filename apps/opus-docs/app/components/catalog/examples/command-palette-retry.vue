<script setup lang="ts">
import { FileText, Search } from "@lucide/vue";
import { defineComponentHandlers, type CommandPaletteGroup, type CommandPaletteItem, type DataSource } from "@connextable/ui";
import { ref } from "vue";

const open = ref(false);
const query = ref("정산");
const report = ref("");
let firstAttempt = true;

const source: DataSource<string, readonly CommandPaletteItem[]> = {
  async read(term, { signal }) {
    await new Promise(resolve => setTimeout(resolve, 500));
    signal.throwIfAborted();
    if (firstAttempt) {
      firstAttempt = false;
      throw new Error("보고서 검색 서비스에 연결하지 못했습니다.");
    }
    const label = "11월 정산 보고서";
    return label.includes(term) ? [{ id: "november", label, description: "온라인 스토어", icon: FileText }] : [];
  },
};
const groups: readonly CommandPaletteGroup<CommandPaletteItem>[] = [{ id: "reports", label: "보고서", source }];

const dialogHandlers = defineComponentHandlers("Dialog", {
  "onUpdate:open"(visible) {
    if (visible) {
      firstAttempt = true;
      query.value = "정산";
    }
    open.value = visible;
  },
});
const paletteHandlers = defineComponentHandlers("CommandPalette", {
  "onSelect:command"({ value: item }) {
    report.value = item.label;
    open.value = false;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIDialog :open="open" title="보고서 검색" v-bind="dialogHandlers">
      <template #trigger><UIButton variant="outline" :icon="Search">보고서 검색 열기</UIButton></template>
      <template #body>
        <UICommandPalette v-model="query" :groups="groups" :active="open" label="보고서 검색"
          placeholder="보고서 이름" v-bind="paletteHandlers" />
      </template>
    </UIDialog>
    <template #footer><output v-if="report">{{ report }} 열림</output></template>
  </PlaygroundExample>
</template>
