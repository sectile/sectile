<script setup lang="ts">
import { computed, watch } from "vue";

const { includeJuly = true, includeSeptember = false } = defineProps<{
  includeJuly?: boolean;
  includeSeptember?: boolean;
}>();

const may = { id: "may", month: "5월", count: 120 };
const june = { id: "june", month: "6월", count: 178 };
const july = { id: "july", month: "7월", count: 238 };
const august = { id: "august", month: "8월", count: 184 };
const september = { id: "september", month: "9월", count: 264 };
const orders = computed(() => [
  may,
  june,
  ...(includeJuly ? [july] : []),
  august,
  ...(includeSeptember ? [september] : []),
]);

const monthCount = defineModel<number>("monthCount", { default: 4 });
watch(() => orders.value.length, count => { monthCount.value = count; });

const domain = { kind: "numeric", minimum: 0, maximum: 300 } as const;

const dom = {
  accessibilityLabel: "선택한 월의 주문 건수",
  getAccessibleDatumLabel(id: string | number) {
    const row = orders.value.find(order => order.id === id);
    return row ? `${row.month} ${row.count}건` : String(id);
  },
};
</script>

<template>
  <UIChart :animate="{ update: true }" :dom="dom">
    <UIChartCartesian>
      <UIChartXAxis id="month" scale="categorical" field="month" :ticks="orders.length" />
      <UIChartYAxis id="orders" scale="linear" field="count" :domain="domain" :ticks="4" label="주문 수" unit="건" />
      <UIChartBar id="monthly-orders" label="주문 수" :data="orders" x-axis="month" y-axis="orders" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
