<script setup lang="ts">
import { defineComponent, type PropType } from 'vue'
import type { StateTransitionContext, TransitionHandler } from '@sectile/opus'

function expectType<T>(_value: T) {}

// @ts-expect-error Button has no transition prop.
useComponentTransition('Button')

type PreviewTransitions = {
  selection: StateTransitionContext<number, 'keyboard'> & { detail: { index: number } }
}
const Preview = defineComponent({
  props: { transition: Function as PropType<TransitionHandler<PreviewTransitions>> },
  render: () => null,
})
const preview = useComponentTransition(Preview, 'selection')
expectType<number | undefined>(preview.latest.value?.detail.index)
preview.transition({ name: 'selection', previous: 0, current: 1, reason: 'keyboard', detail: { index: 1 } })
</script>

<template>
  <Preview :transition="preview.transition" />
</template>
