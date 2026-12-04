<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem } from "@connextable/ui";
import { ref } from "vue";

type DocumentItem = CommandPaletteItem & { readonly keywords: string };

const query = ref("");

const selectedCode = defineModel<string>("selectedCode", { default: "" });

const items: readonly DocumentItem[] = [
  { id: "CS-021", label: "반품 접수 안내", description: "고객지원", keywords: "환불 교환" },
  { id: "OP-103", label: "출고 대기 처리 절차", description: "물류팀", keywords: "배송 송장" },
  { id: "FN-104", label: "월말 마감 체크리스트", description: "재무팀", keywords: "결산 정산" },
  { id: "OP-215", label: "재고 실사 절차", description: "물류팀", keywords: "수량 창고" },
];

const groups: readonly CommandPaletteGroup<DocumentItem>[] = [{
  id: "documents", label: "업무 문서", items,
  filter(term, candidates) {
    const words = term.toLocaleLowerCase().split(/\s+/);
    return candidates.filter(item => {
      const text = `${item.id} ${item.label} ${item.description} ${item.keywords}`.toLocaleLowerCase();
      return words.every(word => text.includes(word));
    });
  },
}];

</script>

<template>
  <UICommandPalette v-model="query" class="document-palette" :groups="groups" label="업무 문서 검색"
    placeholder="문서 이름, 번호 또는 별칭 검색" @select="({ value }) => selectedCode = value.id">
    <template #item="{ item, highlighted }">
      <div class="document-palette__item">
        <div class="document-palette__title">
          <strong>{{ item.label }}</strong>
          <small>{{ item.description }}</small>
        </div>
        <code>{{ item.id }}</code>
        <kbd v-show="highlighted" aria-hidden="true">↵</kbd>
      </div>
    </template>
  </UICommandPalette>
</template>

<style scoped>
.document-palette { inline-size: min(100%, 46rem); }

.document-palette__item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 1.5rem;
  align-items: center;
  gap: var(--ui-space-sm);
  inline-size: 100%;
}

.document-palette__title { display: grid; min-inline-size: 0; overflow-wrap: anywhere; }
.document-palette__title small { color: var(--ui-color-text-muted); }

.document-palette__item :is(code, kbd) {
  padding: var(--ui-space-2xs) var(--ui-space-xs);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-xs);
  background: var(--ui-color-surface);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
  text-align: center;
}
</style>
