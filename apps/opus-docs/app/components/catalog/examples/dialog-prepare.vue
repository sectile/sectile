<script setup lang="ts">
import { useOverlay } from "@connextable/ui";

const reports = [
  { id: "online", name: "온라인 스토어", amount: "₩2,480,000", orders: "148건", held: "2건" },
  { id: "store", name: "오프라인 매장", amount: "₩860,000", orders: "56건", held: "0건" },
];
type Report = (typeof reports)[number];
let storeReportReady = false;

const dialog = useOverlay({
  key: (report: Report) => report.id,
  async load(report: Report, { signal }) {
    // 예제에서는 이미 집계한 보고서를 가져오는 요청을 흉내 냅니다.
    await new Promise<void>(resolve => setTimeout(resolve, 850));
    signal.throwIfAborted();
    if (report.id === "store" && !storeReportReady) {
      // 오프라인 매장 보고서는 첫 조회 뒤에 집계가 끝났다고 가정합니다.
      storeReportReady = true;
      throw new Error("정산 보고서 집계가 진행 중입니다.");
    }
    return {
      name: report.name,
      details: [
        { id: "amount", label: "지급 예정액", value: report.amount },
        { id: "orders", label: "정산 대상 주문", value: report.orders },
        { id: "held", label: "보류 주문", value: report.held },
      ],
    };
  },
  messages: { loading: "정산 보고서를 불러오는 중…", error: "보고서를 아직 열 수 없습니다. 잠시 후 다시 시도하세요." },
});
const rows = reports.map(report => ({ ...report, action: dialog.bind(() => report) }));
</script>

<template>
  <ul class="example-surface--dialog example-surface--dialog-list" aria-label="11월 정산 보고서" role="list">
    <li v-for="row in rows" :key="row.id" class="example-surface__row">
      <div class="example-surface__context">
        <strong>{{ row.name }}</strong>
        <small>2026년 11월 정산 보고서</small>
      </div>
      <UIButton :action="row.action" variant="outline" size="sm" :label="`${row.name} 보고서 보기`"
        aria-haspopup="dialog">보고서 보기</UIButton>
    </li>
  </ul>
  <UIDialog :controller="dialog" title="11월 정산 보고서">
    <template #body="{ data }">
      <div class="ui-field-layout">
        <strong>{{ data.name }}</strong>
        <UIDescriptionList :items="data.details" density="compact" />
      </div>
    </template>
    <template #actions="{ close }"><UIButton @click="close()">닫기</UIButton></template>
  </UIDialog>
</template>

<style scoped src="../dialog-example.css" />
