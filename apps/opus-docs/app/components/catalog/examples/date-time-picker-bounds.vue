<script setup lang="ts">
import type { DateTimeValue } from "@connextable/ui";
import { computed, ref, watch } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const date = { year: 2026, month: 8, day: 22 };
const time = { hour: 10, minute: 0, second: 0, millisecond: 0 };
const appointment = ref<DateTimeValue | null>({ date, time });
const min = { date, time: { ...time, hour: 9 } };
const max = { date: { ...date, day: 24 }, time: { ...time, hour: 17 } };

const units = [
  { value: "hour", label: "시" },
  { value: "minute", label: "시분" },
  { value: "second", label: "시분초" },
] as const;
const unit = ref<(typeof units)[number]["value"] | null>("minute");
const timeOptions = computed(() => ({
  precision: unit.value === "second" ? "second" as const : "minute" as const,
  timeChoices: unit.value === "hour" ? "hour" as const : undefined,
}));

watch(unit, selected => {
  if (!appointment.value || selected === "second") return;
  const { date, time } = appointment.value;
  const minute = selected === "hour" ? 0 : time.minute;
  if (minute === time.minute && time.second === 0 && time.millisecond === 0) return;
  appointment.value = { date, time: { ...time, minute, second: 0, millisecond: 0 } };
});

const code = computed(() => vueExampleCode("UIDateTimeField", {
  script: [
    'import type { DateTimeValue } from "@connextable/ui"',
    "",
    "defineProps<{ min: DateTimeValue; max: DateTimeValue }>()",
    "const appointment = defineModel<DateTimeValue | null>()",
  ],
  attributes: {
    picker: true, "v-model": "appointment", min: { expression: "min" }, max: { expression: "max" },
    inputLayout: "split", label: "검토 예약 일시", ...timeOptions.value,
  },
}));
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" :code="code">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="시간 선택 단위">
        <UISelect v-model="unit" :options="units" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
    </template>
    <UIDateTimeField picker v-model="appointment" :min="min" :max="max" input-layout="split" label="검토 예약 일시" v-bind="timeOptions" />
  </PlaygroundExample>
</template>
