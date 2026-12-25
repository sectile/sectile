<script setup lang="ts" generic="ID extends string">
import {
  TreeReorderRoot, type ReorderInteractionChange, type TreeReorderExpose, type TreeReorderNode,
  type TreeReorderRootProps, type TreeReorderRootSlotProps, type TreeReorderTarget,
} from '@sectile/vue/reorder'
import { computed, useTemplateRef } from 'vue'
import { definedProps } from '../shared/control.attributes'

defineOptions({ inheritAttrs: false })
type MovePredicate = NonNullable<TreeReorderRootProps<ID>['policies']>['canMove']
const props = withDefaults(defineProps<Omit<TreeReorderRootProps<ID>, 'policies' | 'selected' | 'defaultSelected'> & {
  canMove?: MovePredicate
  capacity?: (parent: NoInfer<ID> | null) => number | undefined
}>(), { edgeScroll: true })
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
        as, direction, label, layout, orientation, roleDescription, getSourceIDs,
        keyboardMode: keyboardMode ?? (multiple ? 'preview' : undefined),
      }),
    }"
    :nodes="nodes"
    :controlled="controlled"
    :as-child="asChild"
    :disabled="disabled"
    :handle-only="handleOnly"
    :edge-scroll="edgeScroll"
    :readonly="readonly"
    :multiple="props.multiple"
    :selected="selected"
    @update:selected="selected = $event"
    @update:nodes="emit('update:nodes', $event)"
    @interaction-change="emit('interactionChange', $event)"
    v-slot="state"
  >
    <slot v-bind="state" />
  </TreeReorderRoot>
</template>
