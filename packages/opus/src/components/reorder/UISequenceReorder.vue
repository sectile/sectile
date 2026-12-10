<script setup lang="ts" generic="ID extends string">
import { SequenceReorderRoot, type ReorderInteractionChange, type ReorderRootSlotProps, type SequenceReorderRootProps } from '@sectile/vue/reorder'
import { definedProps } from '../shared/control.attributes'
import { useReorderSelection } from './reorder-selection'

defineOptions({ inheritAttrs: false })
const props = defineProps<SequenceReorderRootProps<ID> & { multiple?: boolean }>()
const selected = defineModel<readonly ID[]>('selected', { default: () => [] })
const emit = defineEmits<{
  'update:items': [items: readonly NoInfer<ID>[]]
  'interactionChange': [change: ReorderInteractionChange<NoInfer<ID>>]
}>()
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
      ...$attrs,
      ...definedProps({
        as, label, orientation, roleDescription, direction, semantics, activationDistance,
        keyboardMode: keyboardMode ?? (multiple ? 'preview' : undefined),
      }),
    }"
    :items="items"
    :controlled="controlled"
    :getSourceIDs="getSourceIDs ?? selectedSources"
    :as-child="asChild"
    :disabled="disabled"
    :handle-only="handleOnly"
    @update:items="emit('update:items', $event)"
    @interaction-change="emit('interactionChange', $event)"
    v-slot="state"
  >
    <slot v-bind="state" />
  </SequenceReorderRoot>
</template>
