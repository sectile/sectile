<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem, DataSource } from "@connextable/ui";
import { computed, ref } from "vue";

const open = ref(false);
const mode = ref<"local" | "remote" | "mixed">("mixed");
const term = ref("");
const last = ref("");
let fail = false;
const local = {
  id: "commands", label: "빠른 명령",
  items: [{ id: "review", label: "검토 대기열 열기" }, { id: "status", label: "배송 현황 열기" }],
};
const source: DataSource<string, readonly CommandPaletteItem[]> = {
  async read(query) {
    await new Promise(resolve => setTimeout(resolve, query.length === 1 ? 1000 : 350));
    if (fail) {
      fail = false;
      throw new Error("검색 서비스에 연결하지 못했습니다.");
    }
    return ["정산 보고서", "정산 내역", "배송 기록", "검토 기록"]
      .filter(label => label.includes(query)).map(label => ({ id: label, label, description: "문서" }));
  },
};
const remote = { id: "documents", label: "지연 조회 문서", source };
const groups = computed<readonly CommandPaletteGroup<CommandPaletteItem>[]>(() => mode.value === "local" ? [local]
  : mode.value === "remote" ? [remote] : [local, remote]);

function select(item: CommandPaletteItem) {
  last.value = item.label;
  open.value = false;
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="example-actions">
      <label>결과 그룹
        <select v-model="mode">
          <option value="local">로컬</option>
          <option value="remote">지연 조회</option>
          <option value="mixed">혼합</option>
        </select>
      </label>
      <UIButton variant="ghost" @click="fail = true">다음 조회 실패</UIButton>
      <UIDialog v-model:open="open" title="작업 시작" trigger-label="명령 검색">
        <template #body>
          <UICommandPalette v-model="term" :groups="groups" :active="open" placeholder="예: 정산" @select="select" />
        </template>
      </UIDialog>
    </div>
    <template #footer><output v-if="last">{{ last }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="./example-actions.css" />
