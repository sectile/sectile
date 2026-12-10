<script setup lang="ts" generic="ID extends string">
import {
  TreeReorderRoot, type TreeReorderExpose, type TreeReorderNode,
  type TreeReorderRootProps, type TreeReorderRootSlotProps, type TreeReorderTarget,
} from '@sectile/vue/reorder'
import { computed, useTemplateRef } from 'vue'
import { omitComponentListeners } from '../../component.events'
import { createTransitionReporter, type TransitionHandler } from '../../component-transitions'
import { definedControlAttrs } from '../shared/control.attributes'
import { observeReorderInteraction, useReorderSelection, type ReorderInteractionTransitionContext } from './reorder-selection'

defineOptions({ inheritAttrs: false })
type MovePredicate = NonNullable<TreeReorderRootProps<ID>['policies']>['canMove']
type Transitions = { interaction: ReorderInteractionTransitionContext<NoInfer<ID>> }
const props = defineProps<Omit<TreeReorderRootProps<ID>, 'policies'> & {
  multiple?: boolean
  canMove?: MovePredicate
  capacity?: (parent: NoInfer<ID> | null) => number | undefined
  transition?: TransitionHandler<Transitions>
}>()
const policies = computed(() => ({
  ...(props.canMove === undefined ? {} : { canMove: props.canMove }),
  ...(props.capacity === undefined ? {} : { capacity: props.capacity }),
}))
const selected = defineModel<readonly ID[]>('selected', { default: () => [] })
const emit = defineEmits<{
  'update:nodes': [nodes: readonly TreeReorderNode<NoInfer<ID>>[]]
}>()
const report = createTransitionReporter<Transitions>(() => props.transition)
const reportInteraction = observeReorderInteraction<ID>(context => report({ name: 'interaction', ...context }))
defineSlots<{
  default?(state: TreeReorderRootSlotProps<ID>): unknown
}>()
const root = useTemplateRef<TreeReorderExpose<ID>>('root')
const rootSelector = '[data-scope="tree-reorder"][data-part="root"]'
const itemSelector = '[data-scope="tree-reorder"][data-part="item"]'
const handleSelector = '[data-scope="tree-reorder"][data-part="handle"]'

function preserveKeyboardFocus(event: KeyboardEvent) {
  if (!event.altKey && event.key !== ' ' && event.key !== 'Enter') return
  const { currentTarget: element, target } = event
  if (!(element instanceof HTMLElement) || !(target instanceof HTMLElement)) return
  const item = target.closest<HTMLElement>(itemSelector)
  if (!item || item.closest(rootSelector) !== element) return
  const id = item.dataset['value']
  const fromHandle = Boolean(target.closest(handleSelector))

  // A move between columns replaces the card while the old card is still leaving.
  requestAnimationFrame(() => {
    if (!event.defaultPrevented) return
    const { activeElement, body } = element.ownerDocument
    if (!element.isConnected || (activeElement !== body && !item.contains(activeElement))) return
    const replacement = Array.from(element.querySelectorAll<HTMLElement>(itemSelector)).find(candidate =>
      candidate !== item && candidate.dataset['value'] === id && candidate.closest(rootSelector) === element,
    )
    const handle = fromHandle ? replacement?.querySelector<HTMLElement>(handleSelector) : undefined
    ;(handle ?? replacement)?.focus({ preventScroll: true })
  })
}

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
      ...omitComponentListeners($attrs, 'onInteractionChange'), policies,
      ...definedControlAttrs({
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
    @keydown.capture="preserveKeyboardFocus"
    @update:nodes="emit('update:nodes', $event)"
    @interaction-change="reportInteraction"
    v-slot="state"
  >
    <slot v-bind="state" />
  </TreeReorderRoot>
</template>
