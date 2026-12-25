<script setup lang="ts" generic="ID extends string = string, Item extends LabeledTreeNode<ID> = LabeledTreeNode<ID>">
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
  type TreeSelectSlots,
} from '@sectile/vue/tree-select'
import { computed, getCurrentInstance, h, ref, useSlots, useTemplateRef } from 'vue'
import { provideClearable, type ClearableProps } from '../clear/clearable'
import { provideRequiredMessage } from '../form/required-message'
import { useControlValue } from '../shared/control-model'
import { definedProps, useInputState } from '../shared/control.attributes'
import type { ControlSize } from '../shared/control.style'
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
const props = withDefaults(defineProps<Omit<TreeSelectRootProps<ID>, 'nodes' | 'policies' | 'open' | 'disabled' | 'readonly' | 'required'
  | 'position' | 'avoidCollisions' | 'flip' | 'shift' | 'closeOnEscape' | 'closeOnInteractOutside' | 'closeOnFocusLeave'> & ClearableProps & {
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
const emit = defineEmits<TreeSelectEmits<ID>>()
defineSlots<TreeSelectSlots<ID> & {
  item?(state: TreeItemSlotProps<Item> & { readonly selected: boolean }): unknown
  empty?(state: { query: string }): unknown
}>()
const slots = useSlots()
const instance = getCurrentInstance()
const byID = computed(() => new Map(props.nodes.map(node => [node.id, node])))
const labelFor = (id: ID) => byID.value.get(id)?.label ?? id
const selectedLabel = (ids: readonly ID[]) => ids.map(labelFor).join(', ')
const fieldDefaults = useFormFieldDefaults()
const messages = useMessages('hierarchical', hierarchicalMessages)
provideRequiredMessage(formMessages => props.selectionMode === 'multiple' ? formMessages.requiredSelection : formMessages.requiredChoice)
const { required, editable } = useInputState(props)

const selection = useControlValue(
  () => props.modelValue,
  props.defaultValue ?? [],
  value => emit('update:modelValue', value),
)
const search = useControlValue(
  () => props.query,
  props.defaultQuery ?? '',
  value => emit('update:query', value),
)

/** The nodes whose label matches the query. An author who searches, or who renders the rows, answers it instead. */
const matches = computed(() => {
  const listeners = instance?.vnode.props
  if (props.matches !== undefined || props.results !== undefined || search.value.value === ''
    || slots['default'] || props.asChild || listeners?.['onSearch'] || listeners?.['onSearchOnce']) return props.matches
  const matcher = createTextMatcher(search.value.value)
  return props.nodes.filter(({ id }) => matcher.test(labelFor(id))).map(({ id }) => id)
})

const rootProps = computed(() => {
  const { clearable: _clearable, clearLabel: _clearLabel, placeholder: _placeholder, size: _size,
    portal: _portal, eligible, selectable, closeOnSelect, ...nativeProps } = props
  return definedProps({
    ...nativeProps,
    matches: matches.value,
    policies: definedProps({ eligible, selectable, closeOnSelect }),
    required: props.required !== undefined || fieldDefaults ? required.value && editable.value : undefined,
  }) as TreeSelectRootProps<ID>
})

function inputAttrs(attrs: Record<string, unknown>) {
  return definedProps({
    id: attrs['id'],
    // TreeSelectInput applies the root label itself.
    'aria-label': attrs['aria-label'] ?? (fieldDefaults ? undefined : messages.value.search),
    'aria-labelledby': attrs['aria-labelledby'],
    'aria-describedby': attrs['aria-describedby'],
    'aria-errormessage': attrs['aria-errormessage'],
    'aria-invalid': attrs['aria-invalid'],
  })
}

function rootAttrs(attrs: Record<string, unknown>) {
  if (slots['default'] || props.asChild) return attrs
  const { id, 'aria-label': _label, 'aria-labelledby': _labelledBy, 'aria-describedby': _describedBy,
    'aria-errormessage': _errorMessage, 'aria-invalid': _invalid, ...root } = attrs
  return root
}
const localOpen = ref(props.defaultOpen ?? false)

provideClearable({
  enabled: () => props.clearable,
  label: () => props.clearLabel,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  hasValue: () => selection.value.value.length > 0 || search.value.value !== '',
  clear() {
    if (selection.value.value.length) selection.set([])
    if (search.value.value !== '') search.set('')
    if (props.open ?? localOpen.value) updateOpen(false)
  },
  reset() {
    selection.reset()
    search.reset()
  },
})

function updateOpen(open: boolean) {
  if (props.open === undefined) localOpen.value = open
  emit('update:open', open)
}

function getInteractiveInput(event: Event) {
  const input = event.target
  if (
    event.defaultPrevented || !(input instanceof HTMLInputElement) ||
    !input.matches('[data-scope="tree-select"][data-part="input"]') ||
    input.closest('[data-scope="tree-select"][data-part="root"]') !== event.currentTarget ||
    input.disabled || input.readOnly
  ) return
  return input
}

function openFromInput(event: MouseEvent) {
  const input = getInteractiveInput(event)
  if (!input) return

  const open = props.open ?? localOpen.value
  if (!open) {
    const inputMethod = event.detail > 0 ? 'pointer' : 'keyboard'
    if (requestOpenChange(details => emit('openChangeRequest', details), true, { inputMethod, event, trigger: input })) updateOpen(true)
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
  'update:open': updateOpen, search: (request: TreeSelectSearchRequest) => emit('search', request),
  openChangeRequest: details => emit('openChangeRequest', details), afterClose: () => emit('afterClose'),
})

function Rows({ state }: { state: TreeSelectRootSlotProps<ID> }) {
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
    afterLabel: id => h('span', { class: 'opus-inset-icon opus-option-indicator', 'aria-hidden': 'true' },
      state.value.includes(id) ? [h(SelectedIcon)] : []),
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
    :query="search.value.value"
    :open="props.open ?? localOpen"
    @update:model-value="selection.set"
    @update:expanded-values="emit('update:expandedValues', $event)"
    @update:highlighted-value="emit('update:highlightedValue', $event)"
    @update:query="search.set"
    @click="openFromInput"
  >
    <slot v-if="$slots['default'] || props.asChild" v-bind="state" />
    <template v-else>
      <UITreeSelectField
        v-bind="inputAttrs($attrs)"
        :size="props.size"
        :placeholder="props.placeholder ?? messages.searchOrSelect"
        :selected="state.value.length > 0"
      />
      <HostPortal :disabled="!props.portal">
        <TreeSelectPopup>
          <Rows v-if="state.getChildren(null).length" :state="state" />
          <div v-else-if="!state.pending && (state.query || $slots['empty'])" role="status">
            <slot name="empty" :query="state.query"><p>{{ messages.noResults }}</p></slot>
          </div>
        </TreeSelectPopup>
      </HostPortal>
    </template>
  </TreeSelectRoot>
</template>
