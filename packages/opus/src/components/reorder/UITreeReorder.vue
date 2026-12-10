<script setup lang="ts" generic="ID extends string">
import {
  TreeReorderRoot, type ReorderInteractionChange, type TreeReorderExpose, type TreeReorderNode,
  type TreeReorderRootProps, type TreeReorderRootSlotProps, type TreeReorderTarget,
} from '@sectile/vue/reorder'
import { computed, useTemplateRef } from 'vue'
import { definedProps } from '../shared/control.attributes'
import { useReorderSelection } from './reorder-selection'

defineOptions({ inheritAttrs: false })
type MovePredicate = NonNullable<TreeReorderRootProps<ID>['policies']>['canMove']
const props = defineProps<Omit<TreeReorderRootProps<ID>, 'policies'> & {
  multiple?: boolean
  canMove?: MovePredicate
  capacity?: (parent: NoInfer<ID> | null) => number | undefined
}>()
const policies = computed(() => ({
  ...(props.canMove === undefined ? {} : { canMove: props.canMove }),
  ...(props.capacity === undefined ? {} : { capacity: props.capacity }),
}))
const selected = defineModel<readonly ID[]>('selected', { default: () => [] })
const emit = defineEmits<{
  'update:nodes': [nodes: readonly TreeReorderNode<NoInfer<ID>>[]]
  'interactionChange': [change: ReorderInteractionChange<NoInfer<ID>>]
}>()
defineSlots<{
  default?(state: TreeReorderRootSlotProps<ID>): unknown
}>()
const root = useTemplateRef<TreeReorderExpose<ID>>('root')

const selectedSources = useReorderSelection({
  multiple: () => props.multiple ?? false,
  locked: () => Boolean(props.disabled || props.readonly),
  contains: id => props.nodes.some(node => node.id === id),
  selected,
})

defineExpose({
  element: computed(() => root.value?.element ?? null),
  move: (id: NoInfer<ID>, target: TreeReorderTarget<NoInfer<ID>>) => root.value?.move(id, target) ?? false,
  canMove: (id: NoInfer<ID>, target: TreeReorderTarget<NoInfer<ID>>) => root.value?.canMove(id, target) ?? false,
  focus: (id?: NoInfer<ID>) => root.value?.focus(id),
})
</script>

<template>
  <TreeReorderRoot
    ref="root"
    v-bind="{
      ...$attrs, policies,
      ...definedProps({
        as, direction, label, layout, orientation, roleDescription,
        keyboardMode: keyboardMode ?? (multiple ? 'preview' : undefined),
      }),
    }"
    :nodes="nodes"
    :controlled="controlled"
    :getSourceIDs="getSourceIDs ?? selectedSources"
    :as-child="asChild"
    :disabled="disabled"
    :handle-only="handleOnly"
    :readonly="readonly"
    @update:nodes="emit('update:nodes', $event)"
    @interaction-change="emit('interactionChange', $event)"
    v-slot="state"
  >
    <slot v-bind="state" />
  </TreeReorderRoot>
</template>
