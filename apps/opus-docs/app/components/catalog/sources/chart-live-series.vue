<script lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { computed, onUnmounted, ref, shallowRef } from "vue";

const windowSize = 40;

const seconds = 1000;

const baseTime = Date.UTC(2026, 10, 21, 3);

function sample(id: number) {
  return Math.round(58 + 22 * Math.sin(id / 29) + 12 * Math.sin(id / 3) + 8 * Math.sin(id));
}

const initialSamples = Array.from({ length: windowSize }, (_, id) => ({
  id,
  time: baseTime + id * seconds,
  count: sample(id),
}));

export const initialLatest = initialSamples.at(-1)!;
</script>

<script setup lang="ts">
import { watch } from "vue";
const samples = shallowRef(initialSamples);

const latest = computed(() => samples.value.at(-1)!);

const latestReading = defineModel<typeof initialLatest>("latestReading", { default: () => initialLatest });

watch(latest, reading => { latestReading.value = reading; });

const running = ref(false);

const updateLabel = defineModel<string>("updateLabel", { default: "초기 관측" });

const timeDomain = computed(() => ({
  kind: "temporal" as const,
  minimum: latest.value.time - (windowSize - 1) * seconds,
  maximum: latest.value.time,
}));

const countDomain = computed(() => {
  const counts = samples.value.slice(-windowSize).map(sample => sample.count);
  return {
    kind: "numeric" as const,
    minimum: Math.floor((Math.min(...counts) - 4) / 10) * 10,
    maximum: Math.ceil((Math.max(...counts) + 4) / 10) * 10,
  };
});

let timer: ReturnType<typeof setInterval> | undefined;

let reviseLatest = true;

function tick() {
  const current = latest.value;
  if (reviseLatest) {
    samples.value = [...samples.value.slice(0, -1), { ...current, count: sample(current.id) + 4 }];
    updateLabel.value = "최근 값 수정";
  } else {
    const id = current.id + 1;
    // Keep one extra observation so the line can cross the moving left edge.
    samples.value = [...samples.value, { id, time: current.time + seconds, count: sample(id) }].slice(-(windowSize + 1));
    updateLabel.value = "새 관측 추가";
  }
  reviseLatest = !reviseLatest;
}

const toggleRunningHandlers = defineComponentHandlers("Button", {
  click() {
    running.value = !running.value;
    if (running.value) timer = setInterval(tick, seconds / 2);
    else clearInterval(timer);
  },
});

onUnmounted(() => clearInterval(timer));
</script>

<template>
  <UIChart animate-updates :dom="{ accessibilityLabel: '실시간 요청 수 시뮬레이션' }">
    <UIChartLegend :items="[{ label: '초당 요청 수', value: `최근 ${windowSize}초` }]" />
    <UIChartCartesian>
      <UIChartXAxis id="time" scale="temporal" field="time" :ticks="6" :domain="timeDomain" />
      <UIChartYAxis id="count" scale="linear" field="count" :domain="countDomain" :ticks="5" label="요청 수 (건)" />
      <UIChartLine id="requests" label="초당 요청 수" :data="samples" x-axis="time" y-axis="count" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
    <div class="example-actions example-actions--footer">
      <UIButton variant="outline" size="sm" v-bind="toggleRunningHandlers">
        {{ running ? "일시정지" : "재생" }}
      </UIButton>
    </div>
  </UIChart>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--footer {
  min-block-size: var(--ui-control-height-small);
  padding-block-start: var(--ui-space-sm);
  border-block-start: 1px solid var(--ui-color-divider);
}

:where(table, [role="table"], [role="grid"], [role="treegrid"], [data-ui-tabular-scroll]) + .example-actions--footer {
  margin-block-start: var(--ui-space-sm);
}

.example-actions--footer > output {
  flex: 1 1 12rem;
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  font-variant-numeric: tabular-nums;
}
</style>
