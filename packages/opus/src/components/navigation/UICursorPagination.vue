<script setup lang="ts">
import { nextTick, shallowRef, watch } from 'vue'
import { NextIcon, PreviousIcon } from '../shared/icons'
import UIIconButton from '../button/UIIconButton.vue'
import { useActionBinding } from '../headless/action-binding'
import type { ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { navigationMessages } from './navigation.messages'

type Step = -1 | 1

interface CursorPaginationProps {
  /** The page that is shown, starting at 1. */
  modelValue: number
  /** Whether a page comes before this one. */
  hasPrevious: boolean
  /** Whether a page follows this one, which a cursor or the answer of the server tells without a total. */
  hasNext: boolean
  /** The page is on its way: the pressed button shows it, and neither button moves on until it has arrived. */
  loading?: boolean
  disabled?: boolean
  size?: Extract<ControlSize, 'sm' | 'md' | 'lg'>
  /** The name of the navigation landmark. */
  label?: string | undefined
}

const { modelValue, hasPrevious, hasNext, loading = false, disabled = false, size = 'sm', label = undefined } = defineProps<CursorPaginationProps>()
const emit = defineEmits<{ 'update:modelValue': [page: number] }>()
const messages = useMessages('navigation', navigationMessages)

// The step whose page is awaited. A wait that starts for another reason, such as a new sort, shows on neither button.
const awaited = shallowRef<Step>()
watch(() => loading, active => { if (!active) awaited.value = undefined })

const move = (step: Step, available: () => boolean) => useActionBinding({
  pending: () => loading && awaited.value === step,
  canInvoke: () => !loading && available(),
  invoke: () => {
    awaited.value = step
    emit('update:modelValue', modelValue + step)
    void nextTick(() => { if (!loading) awaited.value = undefined })
  },
})
// An unavailable button stays in the Tab order, so the button that reached the last page keeps the focus.
const previous = move(-1, () => hasPrevious)
const next = move(1, () => hasNext)
</script>

<template>
  <nav class="opus-cursor-pagination" :aria-label="label ?? messages.pagination">
    <UIIconButton variant="ghost" layout="neutral-icon" :size :disabled :icon="PreviousIcon" :label="messages.previousPage" :action="previous" />
    <span class="opus-cursor-pagination__page" aria-live="polite">{{ messages.page(modelValue) }}</span>
    <UIIconButton variant="ghost" layout="neutral-icon" :size :disabled :icon="NextIcon" :label="messages.nextPage" :action="next" />
  </nav>
</template>

<style>
.opus-cursor-pagination {
  display: flex;
  align-items: center;
  gap: var(--opus-space-xs);
  max-inline-size: 100%;
}

.opus-cursor-pagination__page {
  min-inline-size: 0;
  font-variant-numeric: tabular-nums;
}
</style>
