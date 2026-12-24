<script setup lang="ts" generic="Period extends { readonly year: number; readonly month?: number }">
import type { Component } from 'vue'
import type { CalendarMonthSlotProps, CalendarYearSlotProps } from './calendar-slots'

/** The rows of months or years a period is chosen from, on a page as well as in a list that scrolls. */
const { rows, cell, text, label } = defineProps<{
  rows: readonly (readonly Period[])[]
  cell: Component
  text: (period: Period) => string
  /** The accessible name of a cell whose text alone does not say which period it is. */
  label: (period: Period) => string
}>()
defineSlots<{ default?: (props: Period extends { readonly month: number } ? CalendarMonthSlotProps : CalendarYearSlotProps) => unknown }>()
</script>

<template>
  <div v-for="(periods, index) in rows" :key="index" role="row">
    <component :is="cell" v-for="period in periods" :key="period.month ?? period.year" v-slot="state" :value="period" :aria-label="label(period)">
      <slot v-bind="state" :text="text(period)">{{ text(period) }}</slot>
    </component>
  </div>
</template>
