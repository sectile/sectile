<script setup lang="ts">
import { type DateTimeRange, defineFormHandlers } from '@sectile/opus'
import { object, optional, string } from 'valibot'
import { ref } from 'vue'

const initialRange: DateTimeRange = {
  start: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 9, minute: 0, second: 0, millisecond: 0 } },
  end: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 18, minute: 0, second: 0, millisecond: 0 } },
}

const range = ref<DateTimeRange | null>(initialRange)

const submitted = defineModel<string>('submitted', { default: '' })

const endpoint = optional(object({ date: optional(string()), time: optional(string()) }))

const { schema, bindings: form } = defineFormHandlers({
  schema: object({ period: optional(object({ start: endpoint, end: endpoint })) }),
  submit({ values }) {
    const { start, end } = values.period ?? {}
    submitted.value = start?.date && start.time && end?.date && end.time
      ? `${start.date} ${start.time} ~ ${end.date} ${end.time}`
      : ''
  },
})
</script>

<template>
  <UIForm v-bind="form" :schema>
    <UIDateTimeRangeField v-model="range" name="period" label="예약 기간" precision="minute" />
    <UIFormSubmit>제출</UIFormSubmit>
  </UIForm>
</template>
