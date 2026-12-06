<script setup lang="ts">
const weekdays = ["월", "화", "수", "목", "금", "토", "일"];
const weeklyOrders = [
  [18, 24, 22, 31, 25, 9, 6],
  [26, 31, 30, 28, 34, 14, 8],
  [20, 29, 35, 40, 36, 15, 9],
  [28, 35, 36, 32, 38, 17, 11],
  [30, 37, 31, 28, 44, 16, 12],
  [32, 39, 34, 44, 46, 20, 14],
  [37, 42, 40, 38, 51, 24, 16],
  [34, 29, 13, 0, 0, 10, 8],
  [25, 36, 33, 42, 41, 19, 13],
  [30, 42, 39, 45, 36, 15, 12],
  [43, 47, 39, 46, 55, 23, 16],
  [39, 42, 46, 49, 52, 21, 15],
];
const firstMonday = Date.UTC(2026, 7, 3);
const dayMs = 86_400_000;
const dateLabel = new Intl.DateTimeFormat("ko-KR", {
  month: "long", day: "numeric", weekday: "long", timeZone: "UTC",
});
const cells = weeklyOrders.flatMap((orders, week) => orders.map((count, day) => {
  const date = new Date(firstMonday + (week * weekdays.length + day) * dayMs);
  return {
    id: date.toISOString().slice(0, 10),
    date: dateLabel.format(date),
    week,
    weekday: weekdays[day]!,
    count,
  };
}));
const daysById = new Map(cells.map(cell => [cell.id, cell]));
const weekMonths = weeklyOrders.map((_, week) =>
  new Date(firstMonday + ((week + 1) * weekdays.length - 1) * dayMs).getUTCMonth() + 1);
const weekdayDomain = { kind: "categorical", values: [...weekdays].reverse() } as const;
const maximum = Math.max(...cells.map(cell => cell.count));

function formatTick(value: string | number, axis: { id: string | number }) {
  if (axis.id !== "week" || typeof value !== "number") return;
  const month = weekMonths[value];
  return month !== undefined && month !== weekMonths[value - 1] ? `${month}월` : "";
}

const dom = {
  accessibilityLabel: "2026년 8월부터 10월까지 일별 주문 수",
  getAccessibleDatumLabel(id: string | number) {
    const day = daysById.get(String(id));
    return day ? `${day.date} 주문 ${day.count}건` : String(id);
  },
};
</script>

<template>
  <UIChart :dom :format-tick="formatTick" grid="none">
    <template #default>
      <UIChartCartesian>
        <UIChartXAxis id="week" scale="categorical" field="week" :ticks="weeklyOrders.length" />
        <UIChartYAxis id="weekday" scale="categorical" field="weekday" :ticks="weekdays.length" :domain="weekdayDomain" />
        <UIChartHeatmap id="orders" :data="cells" x-axis="week" y-axis="weekday" value-field="count" label="주문 수" />
      </UIChartCartesian>
      <UIChartScaleLegend label="주문 수 (건)" :minimum="0" :maximum />
      <UIChartPlot><UIChartRenderer /></UIChartPlot>
    </template>
    <template #tooltip="{ label }">
      <strong>{{ label }}</strong>
    </template>
  </UIChart>
</template>
