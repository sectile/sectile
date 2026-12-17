<script setup lang="ts">
import { NextIcon, PreviousIcon } from '../shared/icons'
import type { DateValue } from '@sectile/temporal/date-field'
import { nextTick } from 'vue'
import { captureFocus } from '../../utils/focus-restoration'

const { direction, target } = defineProps<{
  direction: -1 | 1
  target?: DateValue | undefined
  label: string
  scope: string
  unit: 'week' | 'month' | 'year' | 'page'
}>()
const emit = defineEmits<{ navigate: [target: DateValue] }>()

async function navigate(event: MouseEvent) {
  if (!target) return
  const button = event.currentTarget as HTMLButtonElement
  const container = button.parentElement?.parentElement
  const focus = captureFocus(button)
  emit('navigate', target)
  await nextTick()
  // A period at the bound disables this button and a view change replaces it; either way focus goes to the grid.
  if (focus?.element === button && (!button.isConnected || button.disabled) && focus.status !== 'moved') {
    const grid = container?.querySelector<HTMLElement>(':scope > [data-part="grid"]')
    const cell = grid?.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')
    ;(cell ?? grid)?.focus({ preventScroll: true })
  }
}
</script>

<template>
  <button :data-scope="scope" :data-part="`${direction < 0 ? 'previous' : 'next'}-${unit}`"
    :aria-label="label" :disabled="!target" type="button" @click="navigate">
    <PreviousIcon v-if="direction < 0" aria-hidden="true" />
    <NextIcon v-else aria-hidden="true" />
  </button>
</template>
