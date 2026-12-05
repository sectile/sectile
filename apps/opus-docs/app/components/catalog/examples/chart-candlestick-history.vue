<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { candles } from "../sources/chart-candlestick-history.vue";

const selected = ref<string | null>("10");
const days = computed(() => selected.value === "5" ? 5 : 10);
const shown = computed(() => candles.slice(-days.value));
const options = [{ value: "5", label: "최근 5거래일" }, { value: "10", label: "최근 10거래일" }];
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="표시 기간" size="sm" variant="outline" :options />
    </template>
    <Example :days />
    <template #footer>
      <output>최근 {{ days }}거래일, 최저 {{ Math.min(...shown.map(row => row.low)) }}, 최고 {{ Math.max(...shown.map(row => row.high)) }}</output>
    </template>
  </PlaygroundExample>
</template>
