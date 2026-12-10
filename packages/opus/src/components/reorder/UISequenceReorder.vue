<script setup lang="ts" generic="ID extends string">
import { SequenceReorderRoot, type ReorderRootSlotProps, type SequenceReorderRootProps } from '@sectile/vue/reorder'
import { omitComponentListeners } from '../../component.events'
import { createTransitionReporter, type TransitionHandler } from '../../component-transitions'
import { definedProps } from '../shared/control.attributes'
import { observeReorderInteraction, useReorderSelection, type ReorderInteractionTransitionContext } from './reorder-selection'

defineOptions({ inheritAttrs: false })
type Transitions = { interaction: ReorderInteractionTransitionContext<NoInfer<ID>> }
const props = defineProps<SequenceReorderRootProps<ID> & { multiple?: boolean; transition?: TransitionHandler<Transitions> }>()
const selected = defineModel<readonly ID[]>('selected', { default: () => [] })
const emit = defineEmits<{
  'update:items': [items: readonly NoInfer<ID>[]]
}>()
const report = createTransitionReporter<Transitions>(() => props.transition)
const reportInteraction = observeReorderInteraction<ID>(context => report({ name: 'interaction', ...context }))
defineSlots<{
  default?(state: ReorderRootSlotProps<ID>): unknown
}>()

const selectedSources = useReorderSelection({
  multiple: () => props.multiple ?? false,
  locked: () => props.disabled ?? false,
  contains: id => props.items.includes(id),
  selected,
})

</script>

<template>
  <SequenceReorderRoot
    v-bind="{
      ...omitComponentListeners($attrs, 'onInteractionChange'),
      ...definedProps({
        as, label, orientation, roleDescription, keyboardMode: keyboardMode ?? (multiple ? 'preview' : undefined),
      }),
    }"
    :items="items"
    :controlled="controlled"
    :getSourceIDs="getSourceIDs ?? selectedSources"
    :as-child="asChild"
    :disabled="disabled"
    :handle-only="handleOnly"
    @update:items="emit('update:items', $event)"
    @interaction-change="reportInteraction"
    v-slot="state"
  >
    <slot v-bind="state" />
  </SequenceReorderRoot>
</template>
