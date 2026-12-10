<script setup lang="ts">
import { useTemporalDisplay, type TimeValue } from "@connextable/ui";
import { ref } from "vue";
import Example from "../sources/range-calendar-with-time.vue";

const stay = ref({ start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } });

const arrival = ref<TimeValue | null>({ hour: 15, minute: 30, second: 0, millisecond: 0 });

const departure = ref<TimeValue | null>({ hour: 11, minute: 0, second: 0, millisecond: 0 });

const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:stay="stay" v-model:arrival="arrival" v-model:departure="departure" />
    <template #footer>
      <output>{{ display.date(stay.start) }} {{ arrival ? display.time(arrival) : '시간 미선택' }} – {{ display.date(stay.end) }} {{ departure ? display.time(departure) : '시간 미선택' }}</output>
    </template>
  </PlaygroundExample>
</template>
