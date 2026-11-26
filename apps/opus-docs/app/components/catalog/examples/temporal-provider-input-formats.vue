<script setup lang="ts">
import { type DateTimeValue, type TemporalInputFormats } from "@connextable/ui";
import { ref } from "vue";

const inputFormats: TemporalInputFormats = {
  date: { order: ["day", "month", "year"], separator: "/" },
  time: { hourCycle: "h12", separator: ".", dayPeriods: ["오전", "오후"] },
  dateTime: { order: ["time", "date"], separator: ", " },
};
const custom = ref(true);
const date = ref({ year: 2026, month: 8, day: 22 });
const time = ref({ hour: 17, minute: 30, second: 0, millisecond: 0 });
const appointment = ref<DateTimeValue | null>({ date: date.value, time: time.value });
const submitted = ref("");

function submit() {
  if (!appointment.value) return;

  const { date, time } = appointment.value;
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  const day = [String(date.year).padStart(4, "0"), twoDigits(date.month), twoDigits(date.day)].join("-");
  const clock = [twoDigits(time.hour), twoDigits(time.minute)].join(":");
  submitted.value = JSON.stringify({ appointment: `${day}T${clock}` });
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <template #header>
      <UISwitch v-model="custom" variant="outline" size="sm" label="사용자 지정 서식" />
    </template>
    <UITemporalProvider :input-formats="custom ? inputFormats : undefined">
      <UIForm @submit="submit">
        <UIFormField label="방문 날짜">
          <UIDateField v-model="date" />
        </UIFormField>
        <UIFormField label="알림 시간">
          <UITimeField v-model="time" />
        </UIFormField>
        <UIFormField label="예약 일시" name="appointment" required>
          <UIDateTimeField v-model="appointment" />
        </UIFormField>
        <UIFormSubmit>예약 일시 제출</UIFormSubmit>
      </UIForm>
    </UITemporalProvider>
    <template #footer><output aria-label="제출 데이터"><code v-if="submitted">{{ submitted }}</code></output></template>
  </PlaygroundExample>
</template>
