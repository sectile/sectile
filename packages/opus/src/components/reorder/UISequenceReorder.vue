<script setup lang="ts" generic="ID extends string">
import { SequenceReorderRoot, type ReorderInteractionChange, type ReorderRootSlotProps, type SequenceReorderRootProps } from '@sectile/vue/reorder'
import { definedProps } from '../shared/control.attributes'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<Omit<SequenceReorderRootProps<ID>, 'selected' | 'defaultSelected'>>(), { edgeScroll: true })
const selected = defineModel<readonly ID[]>('selected', { default: () => [] })
const emit = defineEmits<{
  'update:items': [items: readonly NoInfer<ID>[]]
  'interactionChange': [change: ReorderInteractionChange<NoInfer<ID>>]
}>()
defineSlots<{
  default?(state: ReorderRootSlotProps<ID>): unknown
}>()

</script>

<template>
  <SequenceReorderRoot
    v-bind="{
      ...$attrs,
      ...definedProps({
        as, label, orientation, roleDescription, direction, semantics, activationDistance, getSourceIDs,
        keyboardMode: keyboardMode ?? (multiple ? 'preview' : undefined),
      }),
    }"
    :items="items"
    :controlled="controlled"
    :as-child="asChild"
    :disabled="disabled"
    :handle-only="handleOnly"
    :edge-scroll="edgeScroll"
    :multiple="props.multiple"
    :selected="selected"
    @update:selected="selected = $event"
    @update:items="emit('update:items', $event)"
    @interaction-change="emit('interactionChange', $event)"
    v-slot="state"
  >
    <slot v-bind="state" />
  </SequenceReorderRoot>
</template>
