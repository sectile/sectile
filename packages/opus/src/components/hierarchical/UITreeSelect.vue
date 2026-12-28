<script setup lang="ts" generic="ID extends string = string, Item extends LabeledTreeNode<ID> = LabeledTreeNode<ID>, Mode extends TreeSelectSelectionMode = 'single'">
import { defineComponentHandlers } from '../../component-handlers'
import { createTextMatcher } from '@sectile/core/text-match'
import { useFormFieldDefaults } from '@sectile/vue/form-boundary'
import { HostPortal } from '@sectile/vue/host-provider'
import {
  requestOpenChange,
  TreeSelectContent,
  TreeSelectItem,
  TreeSelectRoot,
  type TreeSelectEmits,
  type TreeSelectExpose,
  type TreeSelectRootProps,
  type TreeSelectRootSlotProps,
  type TreeSelectSearchRequest,
  type TreeSelectSelectionMode,
  type TreeSelectSlots,
} from '@sectile/vue/tree-select'
import { computed, getCurrentInstance, h, useSlots, useTemplateRef } from 'vue'
import { provideClearable, type ClearableProps } from '../clear/clearable'
import { provideRequiredMessage } from '../form/required-message'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import { useControlValue } from '../shared/control-model'
import { definedProps, splitSpokenAttrs, useInputState } from '../shared/control.attributes'
import { controlRecipe, type ControlSize, type FieldVariant } from '../shared/control.style'
import { SelectedIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { hierarchicalMessages } from './hierarchical.messages'
import { renderTreeChoiceRows, type LabeledTreeNode, type TreeItemSlotProps } from './tree-choice-rows'
import { UITreeSelectGroup } from './tree-groups'
import UITreeSelectDisclosure from './UITreeSelectDisclosure.vue'
import UITreeSelectField from './UITreeSelectField.vue'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'

const TreeSelectPopup = withAnimatedOverlayPart(TreeSelectContent)

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<Omit<TreeSelectRootProps<ID, Mode>, 'nodes' | 'policies' | 'open' | 'disabled' | 'readonly' | 'required'
  | 'position' | 'avoidCollisions' | 'flip' | 'shift' | 'closeOnEscape' | 'closeOnInteractOutside' | 'closeOnFocusLeave'> & ClearableProps & ControlEdgeProps & {
  open?: boolean | undefined
  position?: boolean | undefined
  avoidCollisions?: boolean | undefined
  flip?: boolean | undefined
  shift?: boolean | undefined
  closeOnEscape?: boolean | undefined
  closeOnInteractOutside?: boolean | undefined
  closeOnFocusLeave?: boolean | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
  nodes: readonly (TreeSelectRootProps<ID>['nodes'][number] & LabeledTreeNode<ID> & Item)[]
  placeholder?: string
  size?: ControlSize
  variant?: FieldVariant
  eligible?: (id: NoInfer<ID>) => boolean
  selectable?: (id: NoInfer<ID>, leaf: boolean) => boolean
  closeOnSelect?: boolean | undefined
  /** Renders the popup outside the containers around the field. */
  portal?: boolean
}>(), {
  position: undefined,
  avoidCollisions: undefined,
  flip: undefined,
  shift: undefined,
  closeOnEscape: undefined,
  closeOnInteractOutside: undefined,
  closeOnFocusLeave: undefined,
  portal: true,
  open: undefined,
  disabled: undefined,
  readonly: undefined,
  required: undefined,
  closeOnSelect: undefined,
})
const emit = defineEmits<TreeSelectEmits<ID, Mode>>()
defineSlots<TreeSelectSlots<ID, Mode> & ControlEdgeSlots & {
  item?(state: TreeItemSlotProps<Item> & { readonly selected: boolean }): unknown
  empty?(state: { inputValue: string }): unknown
}>()
const slots = useSlots()
const instance = getCurrentInstance()
const byID = computed(() => new Map(props.nodes.map(node => [node.id, node])))
const labelFor = (id: ID) => byID.value.get(id)?.label ?? id
/** One choice is an ID or null, several are a list. */
type Value = TreeSelectRootSlotProps<ID, Mode>['value']
const chosenIDs = (value: Value): readonly ID[] => [(value || []) as ID | readonly ID[]].flat() as ID[]
const selectedLabel = (value: Value) => chosenIDs(value).map(labelFor).join(', ')
const labelOf = (value: Value) => chosenIDs(value).length ? (props.selectedLabel ?? selectedLabel)(value as NonNullable<Value>) || null : null
const none = () => (props.selectionMode === 'multiple' ? [] : null) as Value
const fieldDefaults = useFormFieldDefaults()
const messages = useMessages('hierarchical', hierarchicalMessages)
provideRequiredMessage(formMessages => props.selectionMode === 'multiple' ? formMessages.requiredSelection : formMessages.requiredChoice)
const { required, editable } = useInputState(props)

const selection = useControlValue<Value>(
  () => props.modelValue as Value | undefined,
  (props.defaultValue ?? none()) as Value,
  value => emit('update:modelValue', value as TreeSelectEmits<ID, Mode>['update:modelValue'][0]),
)
const search = useControlValue(
  () => props.inputValue,
  props.defaultInputValue ?? '',
  value => emit('update:inputValue', value),
)

/** The nodes whose label matches the text. An author who searches, or who renders the rows, answers it instead. */
const matches = computed(() => {
  const listeners = instance?.vnode.props
  if (props.matches !== undefined || props.results !== undefined || search.value.value === ''
    || slots['default'] || props.asChild || listeners?.['onSearch'] || listeners?.['onSearchOnce']) return props.matches
  const matcher = createTextMatcher(search.value.value)
  return props.nodes.filter(({ id }) => matcher.test(labelFor(id))).map(({ id }) => id)
})

const rootProps = computed(() => {
  const { clearable: _clearable, clearLabel: _clearLabel, placeholder: _placeholder, size: _size, variant: _variant,
    portal: _portal, icon: _icon, trailingIcon: _trailingIcon, eligible, selectable, closeOnSelect, ...nativeProps } = props
  return definedProps({
    ...nativeProps,
    matches: matches.value,
    policies: definedProps({ eligible, selectable, closeOnSelect }),
    required: props.required !== undefined || fieldDefaults ? required.value && editable.value : undefined,
  }) as TreeSelectRootProps<ID, Mode>
})

function inputAttrs(attrs: Record<string, unknown>) {
  return definedProps({
    ...splitSpokenAttrs(attrs).spoken,
    id: attrs['id'],
    // TreeSelectInput applies the root label itself.
    'aria-label': attrs['aria-label'] ?? (fieldDefaults ? undefined : messages.value.search),
  })
}

function rootAttrs(attrs: Record<string, unknown>) {
  if (slots['default'] || props.asChild) return attrs
  const { id: _id, ...root } = splitSpokenAttrs(attrs).rest
  return root
}
const popup = useControlValue(() => props.open, props.defaultOpen ?? false, open => emit('update:open', open))

provideClearable({
  enabled: () => props.clearable,
  label: () => props.clearLabel,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  hasValue: () => chosenIDs(selection.value.value).length > 0 || search.value.value !== '',
  clear() {
    if (chosenIDs(selection.value.value).length) selection.set(none())
    if (search.value.value !== '') search.set('')
    if (popup.value.value) popup.set(false)
  },
  reset() {
    selection.reset()
    search.reset()
    popup.reset()
  },
})

function getInteractiveInput(event: Event) {
  const input = event.target
  if (
    event.defaultPrevented || !(input instanceof HTMLInputElement) ||
    !input.matches('[data-scope="tree-select"][data-part="input"]') ||
    input.closest('[data-scope="tree-select"][data-part="root"]') !== event.currentTarget ||
    input.disabled
  ) return
  return input
}

function openFromInput(event: MouseEvent) {
  const input = getInteractiveInput(event)
  if (!input) return

  if (!popup.value.value) {
    const inputMethod = event.detail > 0 ? 'pointer' : 'keyboard'
    if (requestOpenChange(details => emit('openChangeRequest', details), true, { inputMethod, event, trigger: input })) popup.set(true)
    return
  }

  if (event.detail > 0 && input.parentElement?.classList.contains('opus-tree-select-field')) {
    const { left, right, height } = input.getBoundingClientRect()
    const distanceFromEnd = getComputedStyle(input).direction === 'rtl' ? event.clientX - left : right - event.clientX
    if (distanceFromEnd < height) tree.value?.requestClose('trigger')
  }
}

const tree = useTemplateRef<TreeSelectExpose<ID>>('tree')

const treeHandlers = defineComponentHandlers(TreeSelectRoot, {
  'update:open': popup.set, search: (request: TreeSelectSearchRequest) => emit('search', request),
  openChangeRequest: details => emit('openChangeRequest', details), afterClose: () => emit('afterClose'),
})

function Rows({ state }: { state: TreeSelectRootSlotProps<ID, Mode> }) {
  return renderTreeChoiceRows({
    item: TreeSelectItem,
    group: UITreeSelectGroup,
    disclosure: UITreeSelectDisclosure,
    label: labelFor,
    disclosureLabel: messages.value.subitems,
    renderLabel: (id, label, { selected, disabled, expanded }) =>
      slots['item']?.({ id, label, node: byID.value.get(id), selected, disabled, expanded }),
    icon: id => byID.value.get(id)?.icon,
    children: state.getChildren,
    isBranch: state.isBranch,
    afterLabel: (_id, { selected }) => h('span', { class: 'opus-inset-icon opus-option-indicator', 'aria-hidden': 'true' },
      selected ? [h(SelectedIcon)] : []),
  })
}

defineExpose({
  get element() { return tree.value?.element ?? null },
  focus: (options) => tree.value?.focus(options),
  requestClose: (reason) => tree.value?.requestClose(reason),
  resolveSearch: (request, matches) => tree.value?.resolveSearch(request, matches) ?? false,
} satisfies TreeSelectExpose<ID>)
</script>

<template>
  <TreeSelectRoot
    ref="tree"
    v-bind="{ ...rootAttrs($attrs), ...rootProps, ...treeHandlers }"
    v-slot="state"
    :model-value="selection.value.value"
    :selected-label="props.selectedLabel ?? selectedLabel"
    :input-value="search.value.value"
    :open="popup.value.value"
    @update:model-value="selection.set"
    @update:expanded-values="emit('update:expandedValues', $event)"
    @update:highlighted-value="emit('update:highlightedValue', $event)"
    @update:input-value="search.set"
    @click="openFromInput"
  >
    <slot v-if="$slots['default'] || props.asChild" v-bind="state" />
    <template v-else>
      <UITreeSelectField
        v-bind="inputAttrs($attrs)"
        :size="props.size"
        :variant="props.variant"
        :placeholder="props.placeholder ?? messages.searchOrSelect"
        :selection="labelOf(state.value)"
        :open="state.open"
        :icon="props.icon"
        :trailing-icon="props.trailingIcon"
      >
        <template v-if="$slots['leading']" #leading><slot name="leading" /></template>
        <template v-if="$slots['trailing']" #trailing><slot name="trailing" /></template>
      </UITreeSelectField>
      <HostPortal :disabled="!props.portal">
        <TreeSelectPopup v-bind="controlRecipe({ size: props.size }).root">
          <Rows v-if="state.getChildren(null).length" :state="state" />
          <div v-else-if="!state.pending && (state.inputValue || $slots['empty'])" role="status">
            <slot name="empty" :input-value="state.inputValue"><p>{{ messages.noResults }}</p></slot>
          </div>
        </TreeSelectPopup>
      </HostPortal>
    </template>
  </TreeSelectRoot>
</template>
