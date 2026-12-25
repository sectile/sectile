<script setup lang="ts" generic="Input, Result">
import type { AsyncWork } from '@sectile/vue/data-source'
import { useAsyncAction, type AsyncActionOutcome, type AsyncActionState, type AsyncActionStatusChange } from './async-action.controller'

const props = defineProps<{ work: AsyncWork<Input, Result> }>()
const emit = defineEmits<{ statusChange: [change: AsyncActionStatusChange<Awaited<Result>>] }>()

const { state, run, cancel } = useAsyncAction(
  (input: Input, context) => props.work(input, context),
  change => emit('statusChange', change),
)

defineSlots<{
  default(scope: {
    state: AsyncActionState<Awaited<Result>>
    run(input: Input): Promise<AsyncActionOutcome<Awaited<Result>>>
    cancel(reason?: unknown): void
  }): unknown
}>()
</script>

<template>
  <slot :state="state" :run="run" :cancel="cancel" />
</template>
