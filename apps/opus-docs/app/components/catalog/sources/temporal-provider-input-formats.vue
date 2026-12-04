<script setup lang="ts">
import { defineFormHandlers, type DateTimeValue, type TemporalInputFormats } from "@connextable/ui";
import { ref } from "vue";

const inputFormats: TemporalInputFormats = {
  date: { order: ["day", "month", "year"], separator: "/" },
  time: { hourCycle: "h12", separator: ".", dayPeriods: ["오전", "오후"] },
  dateTime: { order: ["time", "date"], separator: ", " },
};

const custom = defineModel<boolean>("custom", { default: true });

const date = ref({ year: 2026, month: 8, day: 22 });

const time = ref({ hour: 17, minute: 30, second: 0, millisecond: 0 });

const appointment = ref<DateTimeValue | null>({ date: date.value, time: time.value });

const submitted = defineModel<string>("submitted", { default: "" });

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    submitted.value = JSON.stringify(values);
  },
});
</script>

<template>
  <UITemporalProvider :input-formats="custom ? inputFormats : undefined">
    <UIForm v-bind="form">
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
</template>
