<script setup lang="ts">
const stages = [
  { id: "view", stage: "상품 조회", sessions: 1200 },
  { id: "cart", stage: "상품 담기", sessions: 640 },
  { id: "checkout", stage: "결제 시작", sessions: 380 },
  { id: "order", stage: "주문 완료", sessions: 250 },
];
const number = new Intl.NumberFormat("ko-KR");
const percent = new Intl.NumberFormat("ko-KR", { style: "percent", maximumFractionDigits: 1 });
const rates = new Map(stages.slice(1).map((stage, index) => [
  stage.id, percent.format(stage.sessions / stages[index]!.sessions),
]));
const stageDomain = { kind: "categorical", values: stages.map(({ stage }) => stage).reverse() } as const;
const dom = {
  accessibilityLabel: "상품 조회에서 주문 완료까지의 전환 퍼널",
  getAccessibleDatumLabel(id: string | number) {
    const stage = stages.find(row => row.id === id);
    if (!stage) return String(id);
    const rate = rates.get(stage.id);
    const label = `${stage.stage} ${number.format(stage.sessions)}세션`;
    return rate ? `${label}, 이전 단계 대비 ${rate}` : label;
  },
};
</script>

<template>
  <UIChart :dom>
    <template #default>
      <UIChartCartesian>
        <UIChartXAxis id="sessions" scale="linear" field="sessions" :ticks="5" label="도달 세션 수" />
        <UIChartYAxis id="stage" scale="categorical" field="stage" :ticks="stages.length" :domain="stageDomain" />
        <UIChartBar id="funnel" :data="stages" x-axis="sessions" y-axis="stage" orientation="horizontal" />
      </UIChartCartesian>
      <UIChartPlot><UIChartRenderer /></UIChartPlot>
    </template>
    <template #tooltip="{ id, title, value }">
      <strong>{{ title }}</strong>
      <span v-if="typeof value === 'number'">{{ number.format(value) }}세션</span>
      <span v-if="rates.has(String(id))">이전 단계 대비 {{ rates.get(String(id)) }}</span>
    </template>
  </UIChart>
</template>
