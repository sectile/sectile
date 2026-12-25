<script setup lang="ts" generic="ID extends string = string, Item extends TransferRootProps<ID>['nodes'][number] = TransferRootProps<ID>['nodes'][number]">
import { FirstIcon, LastIcon, NextIcon, PreviousIcon } from '../shared/icons'
import {
  TransferItem,
  TransferList,
  TransferMove,
  TransferRoot,
  type TransferEmits,
  type TransferExpose,
  type TransferRootProps,
  type TransferRootSlotProps,
  type TransferSide,
} from '@sectile/vue/transfer'
import { computed, useTemplateRef, type Component } from 'vue'
import UIButton from '../button/UIButton.vue'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { provideRequiredMessage } from '../form/required-message'
import { definedProps, useInputState } from '../shared/control.attributes'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { defineRecipe } from '../shared/recipe-variants'
import { selectionMessages } from './selection.messages'

const transferRecipe = defineRecipe({
  slots: { root: {} },
  variants: { composition: { default: { root: { class: 'opus-transfer' } } } },
})

defineOptions({ inheritAttrs: false, __sectileFormLabelMode: 'labelledby' })
type MovePredicate = NonNullable<TransferRootProps<ID>['policies']>['canMove']
const props = withDefaults(defineProps<Omit<TransferRootProps<ID>, 'nodes' | 'policies' | 'disabled' | 'readonly' | 'required'> & {
  nodes: readonly (TransferRootProps<ID>['nodes'][number] & Item)[]
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
  sourceLabel?: string
  targetLabel?: string
  iconFor?: (id: NoInfer<ID>) => Component | undefined
  eligible?: (id: NoInfer<ID>) => boolean
  canMove?: MovePredicate
  size?: ControlSize
  sourceCapacity?: number
  targetCapacity?: number
  maxScan?: number
}>(), {
  disabled: undefined,
  readonly: undefined,
  required: undefined,
})
const emit = defineEmits<Omit<TransferEmits<ID>, 'update:nodes'> & { 'update:nodes': [nodes: readonly Item[]] }>()
defineSlots<{
  default?(state: TransferRootSlotProps<ID>): unknown
  item?(state: { id: ID; side: TransferSide; node: Item; selected: boolean; disabled: boolean }): unknown
}>()

const nodesByID = computed(() => new Map(props.nodes.map(node => [node.id, node])))

/** The node the application gave, under the parent it has now. The owner rebuilds a moved node from its two ids alone. */
function nodeUnder(id: ID, parentID: ID | null): Item {
  const node = nodesByID.value.get(id)!
  return node.parentID === parentID ? node : { ...node, parentID }
}

const root = useTemplateRef<TransferExpose<ID>>('root')
const { required, editable } = useInputState(props)
const rootProps = computed(() => {
  const { sourceLabel, targetLabel, iconFor, nodes, sourceID, targetID, eligible, canMove, size, sourceCapacity, targetCapacity, maxScan, ...optionalProps } = props
  const capacity = definedProps({ source: sourceCapacity, target: targetCapacity })
  const policies = definedProps({ eligible, canMove, capacity, maxScan })
  return { ...definedProps(optionalProps), ...(size && controlRecipe({ size }).root), nodes, sourceID, targetID, policies, required: required.value && editable.value }
})
const messages = useMessages('selection', selectionMessages)
provideRequiredMessage(formMessages => formMessages.requiredSelection)
const sideLabels = computed(() => ({
  source: props.sourceLabel ?? messages.value.availableItems,
  target: props.targetLabel ?? messages.value.selectedItems,
}))
const sides = ['source', 'target'] as const
const actions = [
  { from: 'source', message: 'moveSelectedRight', icon: NextIcon },
  { from: 'target', message: 'moveSelectedLeft', icon: PreviousIcon },
] as const
const bulkActions = [
  { from: 'source', message: 'moveAllRight', icon: LastIcon },
  { from: 'target', message: 'moveAllLeft', icon: FirstIcon },
] as const

defineExpose({
  get element() { return root.value?.element ?? null },
  focus: (side?: TransferSide) => root.value?.focus(side),
  move: (from: TransferSide, ids?: readonly ID[]) => root.value?.move(from, ids) ?? false,
  moveAll: (from: TransferSide) => root.value?.moveAll(from) ?? false,
} satisfies TransferExpose<ID>)
</script>

<template>
  <TransferRoot
    ref="root"
    v-bind="{ ...$attrs, ...rootProps }"
    :class="transferRecipe({ composition: $slots['default'] ? undefined : 'default' }).root.class"
    v-slot="state"
    @update:nodes="emit('update:nodes', $event.map(({ id, parentID }) => nodeUnder(id, parentID)))"
    @move="emit('move', $event)"
    @update:source-value="emit('update:sourceValue', $event)"
    @update:target-value="emit('update:targetValue', $event)"
    @update:source-highlighted-value="emit('update:sourceHighlightedValue', $event)"
    @update:target-highlighted-value="emit('update:targetHighlightedValue', $event)"
    @activate="(side, id) => emit('activate', side, id)"
  >
    <slot v-if="$slots['default']" v-bind="state" />
    <div v-else class="opus-transfer__layout">
      <template v-for="side in sides" :key="side">
        <div v-if="side === 'target'" class="opus-transfer__actions" role="group" :aria-label="messages.moveBetweenLists">
          <TransferMove
            v-for="action in actions"
            :key="action.from"
            :from="action.from"
            :disabled="!(action.from === 'source' ? state.sourceValue : state.targetValue).length"
            as-child
          >
            <UIButton variant="outline" :size="size ?? 'sm'" :label="messages[action.message]" :title="messages[action.message]">
              <template #leading><component :is="action.icon" /></template>
            </UIButton>
          </TransferMove>
          <div class="opus-transfer__bulk">
            <TransferMove v-for="action in bulkActions" :key="action.from" :from="action.from" all as-child>
              <UIButton variant="outline" :size="size ?? 'sm'" :label="messages[action.message]" :title="messages[action.message]">
                <template #leading><component :is="action.icon" /></template>
              </UIButton>
            </TransferMove>
          </div>
        </div>
        <div class="opus-transfer__pane">
          <strong class="opus-transfer__title">{{ sideLabels[side] }}</strong>
          <TransferList
            :side="side"
            :label="sideLabels[side]"
            class="opus-transfer__list"
          >
            <TransferItem
              v-for="id in side === 'source' ? state.sourceItems : state.targetItems"
              :key="id"
              :value="id"
              class="opus-transfer__item"
              v-slot="{ selected, disabled: itemDisabled }"
            >
              <slot name="item" :id="id" :side="side" :node="nodeUnder(id, side === 'source' ? sourceID : targetID)"
                :selected="selected" :disabled="itemDisabled">
                <span v-if="iconFor" class="opus-transfer__item-label"><UIItemIcon :icon="iconFor(id)" />{{ textValue?.(id) ?? id }}</span>
                <template v-else>{{ textValue?.(id) ?? id }}</template>
              </slot>
            </TransferItem>
            <div v-if="!(side === 'source' ? state.sourceItems : state.targetItems).length" class="opus-transfer__empty">
              {{ messages.noItems }}
            </div>
          </TransferList>
        </div>
      </template>
    </div>
  </TransferRoot>
</template>

<style scoped>
.opus-transfer {
  display: block;
  min-inline-size: 0;
  padding: 0;
  border: 0;
}

.opus-transfer__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: var(--opus-space-sm);
}

.opus-transfer__pane {
  --opus-transfer-pane-padding: var(--opus-space-xs);
  --opus-transfer-pane-radius: var(--opus-radius-lg);

  display: flex;
  flex-direction: column;
  min-inline-size: 0;
  padding: var(--opus-transfer-pane-padding);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-transfer-pane-radius);
  background: var(--opus-color-surface);
}

.opus-transfer__title {
  padding: var(--opus-space-sm);
  border-block-end: 1px solid var(--opus-color-divider);
  font-size: var(--opus-font-size-body-sm);
  overflow-wrap: anywhere;
}

.opus-transfer__list {
  flex: 1;
  min-block-size: calc(5 * var(--opus-control-size-height, var(--opus-control-height-sm)));
  max-block-size: calc(7 * var(--opus-control-size-height, var(--opus-control-height-sm)));
  overflow: auto;
  border-radius: max(0px, calc(var(--opus-transfer-pane-radius) - var(--opus-transfer-pane-padding) - 1px));
}

.opus-transfer__list:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}

.opus-transfer__item {
  box-sizing: border-box;
  min-block-size: var(--opus-control-size-height, var(--opus-control-height-sm));
  padding: var(--opus-space-sm);
  border-radius: inherit;
  font-size: var(--opus-control-size-font, var(--opus-font-size-body-sm));
  overflow-wrap: anywhere;
  cursor: var(--opus-input-state-cursor, pointer);

  /* One line of text fits the height of the row; more lines keep the padding. */
  @supports (block-size: 1lh) {
    padding-block: clamp(0px, (var(--opus-control-size-height, var(--opus-control-height-sm)) - 1lh) / 2, var(--opus-space-sm));
  }
}

.opus-transfer__item[data-highlighted]:not(:--opus-feedback-suppressed) {
  background: var(--opus-color-surface-hover);
}

.opus-transfer__item-label {
  display: flex;
  align-items: center;
  gap: var(--opus-space-sm);
}

.opus-transfer__item[aria-selected="true"] {
  background: var(--opus-color-accent-soft);
  color: var(--opus-color-accent);
}

.opus-transfer__empty {
  padding: var(--opus-space-sm);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}

.opus-transfer__actions,
.opus-transfer__bulk {
  display: grid;
  gap: var(--opus-space-xs);
}

.opus-transfer__actions {
  align-self: center;
}

.opus-transfer__bulk {
  padding-block-start: var(--opus-space-xs);
  border-block-start: 1px solid var(--opus-color-divider);
}
</style>
