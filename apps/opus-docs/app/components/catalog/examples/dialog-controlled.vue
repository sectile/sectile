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
    onClick(event) {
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

<style scoped src="../dialog-example.css" />
