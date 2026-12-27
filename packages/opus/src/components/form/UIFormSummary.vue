<script setup lang="ts">
import { FormSummary, type FormSummaryProps, type FormSummarySlotProps } from '@sectile/vue/form'
import { definedProps } from '../shared/control.attributes'

const props = defineProps<Omit<FormSummaryProps, 'asChild'>>()
defineSlots<{ default?(state: FormSummarySlotProps): unknown }>()
</script>

<template>
  <FormSummary v-bind="definedProps(props)" class="opus-form-summary">
    <template v-if="$slots['default']" #default="state"><slot v-bind="state" /></template>
  </FormSummary>
</template>

<style scoped>
.opus-form-summary {
  padding: var(--opus-space-sm) var(--opus-space-md);
  border: 1px solid var(--opus-color-danger-line);
  border-radius: var(--opus-control-radius);
  color: var(--opus-color-danger-ink);
  font-size: var(--opus-font-size-body-sm);
  overflow-wrap: anywhere;
}
</style>
