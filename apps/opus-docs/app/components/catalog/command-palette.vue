<script setup lang="ts">
import { ClipboardList, FileText, Search, Truck, Wallet } from "@lucide/vue";
import { CommandPalette as UICommandPalette, defineComponentHandlers, type CommandPaletteGroup, type CommandPaletteItem, type DataSource } from "@connextable/ui";
import { ref, shallowRef } from "vue";

type Destination = CommandPaletteItem & { readonly detail: string };

const open = ref(false);
const term = ref("");
const shortcuts = [
  { id: "shipping", label: "배송 현황", description: "출고와 배송 상태", icon: Truck, detail: "출고 대기 18건, 배송 중 42건" },
  { id: "settlements", label: "정산 현황", description: "채널별 지급 일정", icon: Wallet, detail: "12월 5일에 ₩2,480,000 지급 예정" },
  { id: "review", label: "검토 대기열", description: "확인이 필요한 주문", icon: ClipboardList, detail: "환불 금액 확인 2건, 배송 주소 확인 4건" },
] as const;
const reports: readonly Destination[] = [
  { id: "november", label: "11월 정산 보고서", description: "온라인 스토어, 11월 30일 작성", icon: FileText, detail: "정산 대상 주문 148건, 별도 확인 2건" },
  { id: "october", label: "10월 정산 보고서", description: "온라인 스토어, 10월 31일 작성", icon: FileText, detail: "정산 대상 주문 132건 지급 완료" },
  { id: "shipping-report", label: "11월 배송 기록", description: "물류팀, 11월 30일 작성", icon: FileText, detail: "배송 완료 624건, 지연 6건" },
];
const destination = shallowRef<Destination>(shortcuts[0]);

// Simulate a report lookup against the example data.
const source: DataSource<string, readonly Destination[]> = {
  async read(query, { signal }) {
    await new Promise(resolve => setTimeout(resolve, 450));
    signal.throwIfAborted();
    return reports.filter(report => report.label.includes(query));
  },
};
const groups: readonly CommandPaletteGroup<Destination>[] = [
  { id: "shortcuts", label: "화면 바로가기", items: shortcuts },
  { id: "reports", label: "보고서", source },
];

const dialogHandlers = defineComponentHandlers("Dialog", {
  "onUpdate:open"(visible) {
    if (visible) term.value = "";
    open.value = visible;
  },
});
const paletteHandlers = defineComponentHandlers(UICommandPalette<Destination>, {
  "onSelect:command"({ value: item }) {
    destination.value = item;
    open.value = false;
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="operations-preview">
      <div class="operations-preview__destination" aria-live="polite">
        <span v-if="destination.icon" class="operations-preview__icon">
          <component :is="destination.icon" aria-hidden="true" />
        </span>
        <div>
          <strong>{{ destination.label }}</strong>
          <p>{{ destination.detail }}</p>
        </div>
      </div>
      <UIDialog :open="open" title="작업과 문서 검색" v-bind="dialogHandlers">
        <template #trigger>
          <UIButton variant="outline" :icon="Search">작업 검색</UIButton>
        </template>
        <template #body>
          <UICommandPalette v-model="term" :groups="groups" :active="open" label="작업과 문서 검색"
            placeholder="화면 또는 보고서 이름" v-bind="paletteHandlers" />
        </template>
        <template #footer-leading>
          <div class="operations-preview__keys">
            <span><kbd>↑</kbd> <kbd>↓</kbd> 이동</span>
            <span><kbd>Enter</kbd> 열기</span>
            <span><kbd>Esc</kbd> 닫기</span>
          </div>
        </template>
      </UIDialog>
    </div>
  </PlaygroundExample>
</template>

<style scoped>
.operations-preview {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-md);
  box-sizing: border-box;
  inline-size: min(100%, 34rem);
  padding: var(--ui-space-md);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}

.operations-preview__destination {
  display: flex;
  align-items: center;
  gap: var(--ui-space-sm);
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.operations-preview__icon {
  display: grid;
  flex: none;
  place-items: center;
  inline-size: var(--ui-control-height-small);
  aspect-ratio: 1;
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-accent-soft);
  color: var(--ui-color-accent);
}

.operations-preview__icon > svg {
  inline-size: 1.125rem;
  block-size: 1.125rem;
}

.operations-preview__destination p {
  margin: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.operations-preview__keys {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-xs) var(--ui-space-md);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}

.operations-preview__keys kbd {
  padding: var(--ui-space-2xs) var(--ui-space-xs);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-xs);
  background: var(--ui-color-surface-muted);
  color: var(--ui-color-text);
  font: inherit;
}
</style>
