<script setup lang="ts">
import DialogDemo from "../sources/dialog-prepare.vue";

const reports = [
  { id: "online", name: "온라인 스토어", amount: "₩2,480,000", orders: "148건", held: "2건" },
  { id: "store", name: "오프라인 매장", amount: "₩860,000", orders: "56건", held: "0건" },
];
let storeReportReady = false;

async function readReport(id: string, signal: AbortSignal) {
  await new Promise<void>(resolve => setTimeout(resolve, 850));
  signal.throwIfAborted();
  const report = reports.find(item => item.id === id);
  if (!report) throw new Error("정산 보고서가 없습니다.");
  if (id === "store" && !storeReportReady) {
    storeReportReady = true;
    throw new Error("정산 보고서 집계가 진행 중입니다.");
  }
  return [
    { id: "amount", label: "지급 예정액", value: report.amount },
    { id: "orders", label: "정산 대상 주문", value: report.orders },
    { id: "held", label: "보류 주문", value: report.held },
  ];
}
</script>

<template>
  <DialogDemo :reports :read-report="readReport" />
</template>
