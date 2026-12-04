<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { computed, ref, shallowRef } from "vue";

const transactions = [
  { id: "ST-1107", title: "온라인 스토어", amount: "₩2,480,000", account: "정산 계좌 (끝자리 3812)" },
  { id: "ST-1108", title: "오프라인 매장", amount: "₩860,000", account: "운영 계좌 (끝자리 9024)" },
];
const open = ref(false);
const selected = shallowRef(transactions[0]!);
const trigger = shallowRef<HTMLElement | null>(null);
const details = computed(() => [
  { id: "number", label: "정산 번호", value: selected.value.id },
  { id: "amount", label: "지급액", value: selected.value.amount },
  { id: "account", label: "입금 계좌", value: selected.value.account },
]);

const rows = transactions.map(transaction => ({
  ...transaction,
  handlers: defineComponentHandlers("Button", {
    click(event) {
      selected.value = transaction;
      trigger.value = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
      open.value = true;
    },
  }),
}));
</script>

<template>
  <ul class="example-surface--dialog example-surface--dialog-list" aria-label="11월 지급 내역" role="list">
    <li v-for="transaction in rows" :key="transaction.id" class="example-surface__row">
      <div class="example-surface__context">
        <strong>{{ transaction.title }}</strong>
        <small>지급액 {{ transaction.amount }}</small>
      </div>
      <UIButton variant="outline" size="sm" :label="`${transaction.title} 지급 내역 보기`" aria-haspopup="dialog"
        v-bind="transaction.handlers">내역 보기</UIButton>
    </li>
  </ul>
  <UIDialog v-model:open="open" :restore-focus-target="trigger">
    <UIDialogPortal>
      <UIDialogOverlay />
      <UIDialogContent>
        <UIDialogTitle>{{ selected.title }} 지급 내역</UIDialogTitle>
        <UIDialogDescription>11월 판매분의 정산 금액과 입금 계좌를 확인합니다.</UIDialogDescription>
        <UIDescriptionList :items="details" density="compact" />
      </UIDialogContent>
    </UIDialogPortal>
  </UIDialog>
</template>

<style scoped>
.example-surface--dialog {
  box-sizing: border-box;
  inline-size: min(100%, 32rem);
  min-inline-size: 0;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-control-radius);
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
}

.example-surface--dialog-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.example-surface__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  padding: var(--ui-space-md);
}

.example-surface__row + .example-surface__row {
  border-block-start: 1px solid var(--ui-color-divider);
}

.example-surface__context {
  flex: 1 1 11rem;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.example-surface__context :is(strong, small, output) {
  display: block;
}

.example-surface__context :is(small, output) {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.example-surface__context output {
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  font-weight: inherit;
}

.example-surface__details {
  inline-size: 100%;
  min-inline-size: 0;
}
</style>
