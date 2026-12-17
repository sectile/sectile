<script setup lang="ts">
import { useActionBinding } from '@sectile/opus'
import { computed, ref } from 'vue'
import Example, { candlesAt, format, tradesPerCandle, tradesToday } from '../sources/chart-candlestick.vue'

const step = ref(0)
const running = ref(false)
const playbackRate = ref(1)

const latest = computed(() => candlesAt(step.value).at(-1)!)
const closed = computed(() => tradesToday(step.value) === tradesPerCandle)

// Close the current day with its remaining trades, then open the next day with its first trade.
function appendCandle() {
  step.value += tradesPerCandle - tradesToday(step.value) + 1
}

// The last trade of the day closes the candle and makes the button unavailable; it stays focusable instead of dropping keyboard focus.
const updateCandle = useActionBinding({
  pending: false,
  canInvoke: () => !running.value && !closed.value,
  invoke: () => { step.value++ },
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :action="updateCandle">현재 봉 갱신</UIButton>
      <UIButton size="sm" variant="outline" :disabled="running" @click="appendCandle">다음 봉 추가</UIButton>
      <InternalChartPlayback v-model:running="running" v-model:rate="playbackRate" :interval="750" @tick="step++" />
    </template>
    <Example :step />
    <template #footer>
      <output :aria-live="running ? 'off' : 'polite'">
        <strong>{{ format.format(latest.date) }}</strong> 시가 {{ latest.open }}, 고가 {{ latest.high }}, 저가 {{ latest.low }}, 종가 {{ latest.close }}
      </output>
    </template>
  </InternalExample>
</template>
