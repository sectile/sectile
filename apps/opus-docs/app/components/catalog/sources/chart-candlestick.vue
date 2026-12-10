<script lang="ts">
const closes = [102, 101, 106, 110, 107, 114, 116, 113, 117, 120, 119, 123, 121, 124, 129, 125, 123, 128, 132, 131];

const initialPrices = closes.map((close, index) => {
  const open = closes[index - 1] ?? 100;
  return {
    date: Date.UTC(2026, 6, index + 1),
    open,
    close,
    high: Math.max(open, close) + 1 + index % 3,
    low: Math.min(open, close) - 1 - (index + 1) % 3,
  };
});

export const initialLatest = initialPrices.at(-1)!;

export const format = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", timeZone: "UTC" });
</script>

<script setup lang="ts">
import { computed, onMounted, shallowRef, watch } from "vue";

const { running = true, playbackRate = 1 } = defineProps<{ running?: boolean; playbackRate?: number }>();

const prices = shallowRef(initialPrices);

const latest = computed(() => prices.value.at(-1)!);

const latestReading = defineModel<typeof initialLatest>("latestReading", { default: () => initialLatest });

watch(latest, reading => { latestReading.value = reading; });

const day = 86_400_000;

const visibleCandles = 20;

const recentWindow = { kind: "duration", milliseconds: 12 * day } as const;

const tickInterval = 750;

const ticksPerCandle = 4;

const timeDomain = computed(() => ({
  kind: "temporal" as const,
  minimum: prices.value[0]!.date - day / 2,
  maximum: latest.value.date + day / 2,
}));

const priceDomain = computed(() => ({
  kind: "numeric" as const,
  minimum: Math.floor((Math.min(...prices.value.map(candle => candle.low)) - 2) / 5) * 5,
  maximum: Math.ceil((Math.max(...prices.value.map(candle => candle.high)) + 2) / 5) * 5,
}));

const layers = { open: "open", high: "high", low: "low", close: "close" } as const;

const fields = ["open", "high", "low", "close"] as const;

const labels = { open: "시가", high: "고가", low: "저가", close: "종가" } as const;

const pricesByDate = computed(() => new Map(prices.value.map(price => [price.date, price])));

const priceLabels = computed(() => new Map<string, string>(prices.value.flatMap(price => fields.map(field => [
  `${field}-${price.date}`,
  `${format.format(price.date)} ${labels[field]} ${price[field]}`,
] as const))));

const legend = [
  { label: "상승", color: "var(--ui-chart-rise)" },
  { label: "하락", color: "var(--ui-chart-fall)" },
];

let updatesInCandle = 0;

let priceUpdates = 0;

let seed = 16377;

function priceMove(close: number) {
  const index = priceUpdates++;
  if (index < 2) return index + 3;
  seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
  const noise = seed / 2 ** 32 - 0.5;
  const baseline = 132 + 9 * Math.sin(index / 31);
  const volatility = 4 + 5 * (0.5 + 0.5 * Math.sin(index / 12));
  return Math.round((baseline - close) * 0.1 + noise * volatility);
}

function updateCandle() {
  const current = latest.value;
  const close = Math.max(1, current.close + priceMove(current.close));
  prices.value = [...prices.value.slice(0, -1), {
    ...current,
    close,
    high: Math.max(current.high, close),
    low: Math.min(current.low, close),
  }];
  updatesInCandle++;
}

function appendCandle() {
  const { date, close } = latest.value;
  const next = { date: date + day, open: close, high: close, low: close, close };
  prices.value = [...prices.value, next].slice(-visibleCandles);
  updatesInCandle = 0;
}

function tick() {
  if (updatesInCandle >= ticksPerCandle - 1) appendCandle();
  else updateCandle();
}

defineExpose({ updateCandle, appendCandle });

onMounted(() => {
  watch([() => running, () => playbackRate], ([active, rate], _, onCleanup) => {
    if (!active) return;
    const timer = setInterval(tick, tickInterval / rate);
    onCleanup(() => clearInterval(timer));
  }, { immediate: true });
});

function accessiblePriceLabel(id: string | number) {
  return priceLabels.value.get(String(id)) ?? String(id);
}
</script>

<template>
  <UIChart :animate="{ update: true }" tooltip="shared" :candlesticks="layers" :dom="{
    accessibilityLabel: '가상 종목 일봉',
    getAccessibleDatumLabel: accessiblePriceLabel,
  }">
    <template #default>
      <UIChartLegend :items="legend" />
      <UIChartCartesian>
        <UIChartXAxis id="date" field="date" scale="temporal" :ticks="6" :domain="timeDomain">
          <UIChartAxisView :trailing="recentWindow" :minimum-span="4 * day" update="follow-end" />
        </UIChartXAxis>
        <UIChartYAxis id="price" scale="linear" :domain="priceDomain" :ticks="6" label="가격" />
        <UIChartScatter
          v-for="field in fields"
          :id="layers[field]"
          :key="field"
          :label="labels[field]"
          :data="prices"
          :get-id="price => `${field}-${price.date}`"
          :get-y="price => price[field]"
          x-axis="date"
          y-axis="price"
        />
        <UIChartExternalViewControls />
      </UIChartCartesian>
      <UIChartPlot><UIChartRenderer /></UIChartPlot>
      <UIChartViewControls axis="date">
        <UIChartZoomControl direction="in" label="확대">확대</UIChartZoomControl>
        <UIChartZoomControl direction="out" label="축소">축소</UIChartZoomControl>
        <UIChartResetView to="latest" label="최근 12일로 이동">최근 12일로 이동</UIChartResetView>
      </UIChartViewControls>
    </template>
    <template #tooltip="{ title, x }">
      <strong>{{ title }}</strong>
      <template v-if="typeof x === 'number' && pricesByDate.has(x)">
        <div v-for="field in fields" :key="field" class="ui-chart-tooltip__value">
          <span>{{ labels[field] }}</span>
          <strong>{{ pricesByDate.get(x)?.[field] }}</strong>
        </div>
      </template>
    </template>
  </UIChart>
</template>
