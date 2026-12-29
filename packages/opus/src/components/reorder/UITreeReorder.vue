<script setup lang="ts" generic="ID extends string, Node extends TreeReorderNode<ID> = TreeReorderNode<ID>">
import {
  TreeReorderRoot, type ReorderInteractionChange, type TreeReorderExpose, type TreeReorderNode,
  type TreeReorderRootProps, type TreeReorderRootSlotProps, type TreeReorderTarget,
} from '@sectile/vue/reorder'
import { computed, useTemplateRef } from 'vue'
import { definedProps } from '../shared/control.attributes'

defineOptions({ inheritAttrs: false })
type MovePredicate = NonNullable<TreeReorderRootProps<ID>['policies']>['canMove']
const props = withDefaults(defineProps<Omit<TreeReorderRootProps<ID>, 'nodes' | 'policies' | 'selected' | 'defaultSelected'> & {
  /** Your own records. A moved one keeps every field and changes only its `parentID`. */
  nodes: readonly (Node & TreeReorderNode<ID>)[]
  canMove?: MovePredicate
  capacity?: (parent: NoInfer<ID> | null) => number | undefined
}>(), { edgeScroll: true })
const policies = computed(() => ({
  ...(props.canMove === undefined ? {} : { canMove: props.canMove }),
  ...(props.capacity === undefined ? {} : { capacity: props.capacity }),
}))
const selected = defineModel<readonly ID[]>('selected', { default: () => [] })
const emit = defineEmits<{
  'update:nodes': [nodes: readonly NoInfer<Node>[]]
  'interactionChange': [change: ReorderInteractionChange<NoInfer<ID>>]
}>()
defineSlots<{
  default?(state: TreeReorderRootSlotProps<ID, Node>): unknown
}>()
const root = useTemplateRef<TreeReorderExpose<ID>>('root')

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
        as, direction, label, layout, orientation, roleDescription, getSourceIds,
        selectionMode, keyboardMode: keyboardMode ?? (selectionMode === 'multiple' ? 'preview' : undefined),
      }),
    }"
    :nodes="nodes"
    :controlled="controlled"
    :as-child="asChild"
    :disabled="disabled"
    :handle-only="handleOnly"
    :edge-scroll="edgeScroll"
    :readonly="readonly"
    :selected="selected"
    @update:selected="selected = $event"
    @update:nodes="emit('update:nodes', $event)"
    @interaction-change="emit('interactionChange', $event)"
    v-slot="state"
  >
    <slot v-bind="state" />
  </TreeReorderRoot>
</template>
