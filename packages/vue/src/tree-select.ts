import { computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, provide, shallowRef, ssrContextKey, useId, watch,
  type ComputedRef, type DefineSetupFnComponent, type EmitsToProps, type PropType, type PublicProps, type ShallowRef, type SlotsType, type VNodeChild } from 'vue'
import { createTree, type TreeNodeInput } from '@sectile/core/tree'
import { unwrap } from '@sectile/core/result'
import type { TreeSelectSearchRequest, TreeSelectPolicies, TreeSelectState } from '@sectile/core/tree-select'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { connectTreeSelect, createTreeSelectController, type PopupOpenChangeRequestDetails, type TreeSelectConnection, type TreeSelectController, type TreeSelectControlledValues } from '@sectile/dom/tree-select'
import { stableIDElementToken } from '@sectile/dom/identity'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { anchoredPopupProps } from './internal/position-options.js'
import { overlayTriggerAttributes, useOverlayContent, type OverlayContext, type OverlayRootEmit } from './overlay/overlay-root.js'
import { choicePopupEmits, type ChoicePopupOpenChangeRequestHandler, type ChoicePopupRootExpose, type ChoicePopupRootProps } from './overlay/popup-choice.js'
import { listPopupOperations, useEditableChoicePopup, type EditableChoicePopup } from './overlay/popup-editable.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { useNextTickTask } from './internal/scheduled-task.js'
import { captureCollectionSlot, reconcileCollectionState, sameIDs } from './internal/collection.js'
import { createTreeGroup, createTreeItem, createTreeDisclosure, provideTreeParts } from './internal/tree-parts.js'
import { hiddenSelectSubmissionCapabilities, provideFormControlOwner, useCompositeFormControl, useFormControlFlags, useFormSubmissionProps } from './form/control.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import type { TreeViewGroupProps, TreeViewItemSlotProps, TreeViewPartProps } from './tree-view.js'

export type { TreeSelectSearchRequest, TreeSelectPolicies } from '@sectile/core/tree-select'
export type { LayerCloseReason, PopupOpenChangeRequestDetails } from '@sectile/dom/dialog'
/** For an owner of the open state that opens from input of its own, which asks like any other. */
export { requestOpenChange } from '@sectile/dom/dialog'
export type TreeSelectOpenChangeRequestHandler = ChoicePopupOpenChangeRequestHandler
export interface TreeSelectRootProps<ID extends string = string> extends TreeViewPartProps, ChoicePopupRootProps {
  readonly nodes: readonly TreeNodeInput<ID>[]
  readonly selectionMode?: 'single' | 'multiple'
  readonly modelValue?: readonly NoInfer<ID>[]; readonly defaultValue?: readonly NoInfer<ID>[]
  readonly selectedLabel?: (selected: readonly NoInfer<ID>[]) => string | null
  readonly expandedValues?: readonly NoInfer<ID>[]; readonly defaultExpandedValues?: readonly NoInfer<ID>[]
  readonly highlightedValue?: NoInfer<ID> | null; readonly defaultHighlightedValue?: NoInfer<ID> | null
  readonly query?: string; readonly defaultQuery?: string
  readonly matches?: readonly NoInfer<ID>[]
  readonly results?: TreeSelectControlledValues<NoInfer<ID>>['results']
  readonly disabledItems?: readonly NoInfer<ID>[]; readonly policies?: TreeSelectPolicies<NoInfer<ID>>
  readonly disabled?: boolean; readonly?: boolean; readonly label?: string
  readonly name?: string; readonly form?: string; readonly required?: boolean
}
export interface TreeSelectRootSlotProps<ID extends string = string> {
  readonly value: readonly ID[]; readonly expandedValues: readonly ID[]; readonly highlightedValue: ID | null
  readonly query: string; readonly open: boolean; readonly pending: boolean; readonly disabled: boolean; readonly: boolean
  readonly request: TreeSelectSearchRequest
  getChildren(parent: ID | null): readonly ID[]
  isBranch(id: ID): boolean
}
export type TreeSelectEmits<ID extends string = string> = {
  'update:modelValue': [value: readonly NoInfer<ID>[]]; 'update:expandedValues': [value: readonly NoInfer<ID>[]]
  'update:highlightedValue': [value: NoInfer<ID> | null]; 'update:query': [query: string]; 'update:open': [open: boolean]
  openChangeRequest: [details: PopupOpenChangeRequestDetails]; afterClose: []; search: [request: TreeSelectSearchRequest]
}
export interface TreeSelectSlots<ID extends string = string> { default?: (state: TreeSelectRootSlotProps<ID>) => VNodeChild }
export interface TreeSelectExpose<ID extends string = string> extends ChoicePopupRootExpose {
  readonly element: HTMLInputElement | null
  focus(options?: FocusOptions): void
  resolveSearch(request: TreeSelectSearchRequest, matches: readonly NoInfer<ID>[]): boolean
}
export interface TreeSelectItemProps extends TreeViewPartProps { readonly value: string; readonly disabled?: never }
export type TreeSelectGroupProps = TreeViewGroupProps
export interface TreeSelectDisclosureProps extends TreeViewPartProps { readonly for: string }
export type TreeSelectPartProps = TreeViewPartProps
export interface TreeSelectValueSlotProps { readonly label: string | null; readonly visible: boolean }
interface Context {
  readonly state: ComputedRef<TreeSelectRootSlotProps>
  slot(): TreeSelectRootSlotProps
  readonly snapshot: ComputedRef<TreeSelectState<string>>
  readonly inputID: string; readonly overlay: OverlayContext
  readonly controlProps: ComputedRef<Readonly<Record<string, unknown>>>
  readonly required: ComputedRef<boolean>
  readonly selectedLabel: ComputedRef<string | null>
  readonly display: ComputedRef<'selection' | 'query' | undefined>
  registerInput(element: unknown): void
  setInputComposing(composing: boolean): void
  elementID(id: string): string
}
const key = /* @__PURE__ */ Symbol('SectileTreeSelect')
const empty: readonly string[] = /* @__PURE__ */ Object.freeze([])
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } }
function useRoot(name: string): Context { const root = inject<Context>(key); if (!root) throw new TypeError(`${name} must be used inside TreeSelectRoot.`); return root }

const RootImplementation = /* @__PURE__ */ defineComponent({
  name: 'SectileTreeSelectRoot', inheritAttrs: false,
  props: {
    nodes: { type: Array as PropType<readonly TreeNodeInput<string>[]>, required: true }, selectionMode: { type: String as PropType<'single' | 'multiple'>, default: 'single' },
    modelValue: { type: Array as PropType<readonly string[]>, default: undefined }, defaultValue: { type: Array as PropType<readonly string[]>, default: () => empty },
    selectedLabel: { type: Function as PropType<(selected: readonly string[]) => string | null>, default: undefined },
    expandedValues: { type: Array as PropType<readonly string[]>, default: undefined }, defaultExpandedValues: { type: Array as PropType<readonly string[]>, default: () => empty },
    highlightedValue: { type: String as PropType<string | null>, default: undefined }, defaultHighlightedValue: { type: String as PropType<string | null>, default: null },
    query: { type: String, default: undefined }, defaultQuery: { type: String, default: '' },
    ...anchoredPopupProps, unmountOnExit: { type: Boolean, default: false },
    matches: { type: Array as PropType<readonly string[]>, default: undefined }, results: { type: Object as PropType<TreeSelectControlledValues<string>['results']>, default: undefined },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => empty }, policies: { type: Object as PropType<TreeSelectPolicies<string>>, default: undefined },
    disabled: { type: Boolean, default: undefined }, readonly: { type: Boolean, default: undefined }, required: { type: Boolean, default: undefined },
    label: String, name: String, form: String,
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_value: readonly string[]): boolean => true, 'update:expandedValues': (_value: readonly string[]): boolean => true,
    'update:highlightedValue': (_value: string | null): boolean => true, 'update:query': (_value: string): boolean => true,
    ...choicePopupEmits, search: (_request: TreeSelectSearchRequest): boolean => true },
  slots: Object as SlotsType<TreeSelectSlots>,
  setup(props, { attrs, emit, slots, expose }) {
    const input = shallowRef<HTMLInputElement>(), submission = shallowRef<HTMLSelectElement>()
    const controller = shallowRef<TreeSelectController<string>>(), accepted = shallowRef<RevisionSnapshot<TreeSelectState<string>>>()
    const editing = shallowRef(false)
    const hasSelectedLabel = computed(() => props.selectedLabel !== undefined)
    const flags = useFormControlFlags(props)
    const disabled = computed(() => flags.value.disabled), readonly = computed(() => flags.value.readonly)
    const required = computed(() => flags.value.required)
    const inputID = `sectile-tree-select-${useId()}`
    const items = new Map<HTMLElement, string>(), disclosures = new Map<HTMLElement, string>()
    let alive = true, generation = 0
    /** True while the controller still has the tree or policies of an earlier render. */
    let sourceStale = false
    const controlled = {
      value: useControlledStateInvariant('TreeSelectRoot', 'modelValue', () => props.modelValue),
      expansion: useControlledStateInvariant('TreeSelectRoot', 'expandedValues', () => props.expandedValues),
      cursor: useControlledStateInvariant('TreeSelectRoot', 'highlightedValue', () => props.highlightedValue),
      query: useControlledStateInvariant('TreeSelectRoot', 'query', () => props.query), open: useControlledStateInvariant('TreeSelectRoot', 'open', () => props.open),
    }
    const initial = { value: props.defaultValue, expansion: props.defaultExpandedValues, cursor: props.defaultHighlightedValue, query: props.defaultQuery, open: props.defaultOpen }
    const snapshot = computed(() => accepted.value!.state)
    const selectedIDs = computed<readonly string[]>((previous) => {
      const ids = snapshot.value.selection.selected
      return previous !== undefined && (previous === ids || sameIDs(previous, ids)) ? previous : ids
    })
    const selectedLabel = computed(() => !hasSelectedLabel.value || selectedIDs.value.length === 0 ? null : props.selectedLabel?.(selectedIDs.value) || null)
    const navigationTree = computed(() => snapshot.value.results?.tree ?? controller.value!.tree)
    const expandedIDs = computed(() => snapshot.value.view.expansion.ids)
    const navigation = computed(() => navigationTree.value.visible(expandedIDs.value))
    const publish = (): void => { if (alive && controller.value) accepted.value = controller.value.getSnapshot() }
    const refreshParts = (connection: TreeSelectConnection<string>): void => {
      for (const [element, id] of items) connection.setItemAttributes(element, { id })
      for (const [element, id] of disclosures) connection.setDisclosureAttributes(element, id)
    }
    const refresh = (): void => {
      publish()
      const connection = popup.connection(); if (!connection) return
      refreshParts(connection); connection.render()
    }
    // The controller also serves SSR and outlives the connection of the input to it.
    const popup: EditableChoicePopup<TreeSelectConnection<string>> = useEditableChoicePopup<TreeSelectConnection<string>>({
      ...listPopupOperations,
      scope: 'tree-select', disabled: () => disabled.value,
      prepare: () => { if (sourceStale) { sourceStale = false; build() } },
      connect: list => !alive || !input.value || !controller.value ? undefined : connectTreeSelect({ ...list, controller: controller.value, input: input.value,
        ...(hasSelectedLabel.value ? { onInputEditingChange: (value: boolean) => { editing.value = value } } : {}),
        getItemElementID: elementID, onUpdate: popup.update }),
      // Only the open state is due here; the watcher below takes the other props over once the tree matches them.
      syncOpen: (connection, open) => {
        const { state } = connection.getSnapshot()
        return connection.syncControlledValues({ ...(controlled.value ? { value: state.selection.selected } : {}), ...(controlled.expansion ? { expandedValues: state.expansion.ids } : {}),
          ...(controlled.cursor ? { highlightedValue: state.view.cursor.current } : {}), ...(controlled.query ? { query: state.request.query } : {}), open })
      },
      publish: connection => { publish(); refreshParts(connection) },
    }, props as typeof props & { readonly disabled: boolean }, emit as unknown as OverlayRootEmit)
    const { active, open } = popup.context
    const elementID = (id: string): string => `${popup.context.contentID}-${stableIDElementToken(id)}`
    const display = computed(() => !hasSelectedLabel.value ? undefined : !open.value && !editing.value && selectedLabel.value !== null ? 'selection' : 'query')
    const values = (): TreeSelectControlledValues<string> => ({
      ...(controlled.value ? { value: props.modelValue as readonly string[] } : {}),
      ...(controlled.expansion ? { expandedValues: props.expandedValues as readonly string[] } : {}),
      ...(controlled.cursor ? { highlightedValue: props.highlightedValue as string | null } : {}),
      ...(controlled.query ? { query: props.query as string } : {}), ...(controlled.open ? { open: props.open as boolean } : {}),
      ...(props.results === undefined ? {} : { results: props.results }),
    })
    const build = (reset = false): void => {
      if (!alive) return
      const prior = controller.value?.getSnapshot().state, previous = reset ? undefined : prior, tree = createTree(props.nodes)
      const requested = controlled.value ? props.modelValue as readonly string[] : previous?.selection.selected ?? initial.value
      const value = prior ? reconcileCollectionState(tree.preorder().ids, requested, null, empty, props.selectionMode, { preserveNullCurrent: true }).selected : requested
      const expanded = tree.normalizeExpansion(controlled.expansion ? props.expandedValues as readonly string[] : previous?.expansion.ids ?? initial.expansion).ids
      const query = controlled.query ? props.query as string : previous?.request.query ?? initial.query
      const requestedCursor = controlled.cursor ? props.highlightedValue as string | null : previous?.view.cursor.current ?? initial.cursor
      const visible = tree.visible(expanded).ids
      const cursor = !prior ? requestedCursor : query === ''
        ? reconcileCollectionState(visible, empty, requestedCursor, props.disabledItems, 'multiple', { preserveNullCurrent: true }).current
        : controlled.cursor ? requestedCursor : null
      const nextGeneration = generation + 1, current = (): boolean => alive && generation === nextGeneration
      const next = unwrap(createTreeSelectController({ tree, selectionMode: props.selectionMode, disabled: disabled.value, readOnly: readonly.value, disabledItems: props.disabledItems,
        ...(props.policies === undefined ? {} : { policies: props.policies }), ...(props.matches === undefined ? {} : { matches: props.matches }),
        ...(controlled.value ? { value } : { defaultValue: value }), ...(controlled.expansion ? { expandedValues: expanded } : { defaultExpandedValues: expanded }),
        ...(controlled.cursor ? { highlightedValue: cursor } : { defaultHighlightedValue: cursor }), ...(controlled.query ? { query } : { defaultQuery: query }),
        ...(controlled.open ? { open: props.open as boolean } : { defaultOpen: previous?.open ?? initial.open }),
        onValueChange: value => { if (current()) emit('update:modelValue', value) }, onExpandedValuesChange: value => { if (current()) emit('update:expandedValues', value) },
        onHighlightedValueChange: value => { if (current()) emit('update:highlightedValue', value) }, onQueryChange: value => { if (current()) emit('update:query', value) },
        onOpenChangeRequest: details => { if (current()) popup.overlay.openChange.request(details) },
        onOpenChange: (value, details) => { if (current()) popup.overlay.openChange.change(value, details) }, onSearch: request => { if (current()) emit('search', request) },
        onUpdate: () => { if (current()) refresh() },
      }))
      const old = controller.value; if (old && !reset) popup.drop()
      generation = nextGeneration; controller.value = next; old?.dispose(); publish()
      if (previous && !sameIDs(requested, value)) emit('update:modelValue', value)
      if (previous && requestedCursor !== cursor) emit('update:highlightedValue', cursor)
    }
    build()
    const getChildren = (parent: string | null): readonly string[] => {
      if (!alive || !controller.value) return empty
      const tree = snapshot.value.results?.tree ?? controller.value!.tree
      return parent === null ? tree.roots.ids : tree.childrenOf(parent)?.ids ?? empty
    }
    const isBranch = (id: string): boolean => alive && controller.value?.tree.isLeaf(id) === false
    const state = computed<TreeSelectRootSlotProps>(() => ({ value: snapshot.value.selection.selected, expandedValues: snapshot.value.view.expansion.ids,
      highlightedValue: snapshot.value.view.cursor.current, query: snapshot.value.request.query, open: open.value, pending: snapshot.value.pending,
      request: snapshot.value.request, disabled: disabled.value || !active.value, readonly: readonly.value, getChildren, isBranch }))
    const slot = captureCollectionSlot(() => state.value)
    const readSlot = () => slot.live
    const resetTask = useNextTickTask(() => { if (alive) { sourceStale = false; popup.reset(initial.open, () => build(true)) } })
    const submissionProps = useFormSubmissionProps({ element: submission, capabilities: hiddenSelectSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({ root: input, focusTarget: input, validationTarget: submission, labelMode: 'for',
      submissions: [{ element: submission, capabilities: hiddenSelectSubmissionCapabilities }],
      getValue: () => snapshot.value.selection.selected, isValueEqual: (left, right) => Array.isArray(left) && Array.isArray(right) && sameIDs(left, right),
      reset: resetTask.schedule,
    })
    provideFormControlOwner()
    provide<Context>(key, { state, slot: readSlot, snapshot, inputID, overlay: popup.context, elementID, controlProps: participation.controlProps, required,
      selectedLabel, display, setInputComposing: popup.setEditing,
      registerInput: node => { const next = typeof HTMLInputElement !== 'undefined' && node instanceof HTMLInputElement ? node : undefined; if (input.value !== next) { input.value = next; popup.replaceInput() } },
    })
    provideTreeParts({ scope: 'tree-select', state, slot: readSlot,
      disabledItems: computed(() => ({ has: (id: string) => slot.value.pending || controller.value?.isDisabled(id) !== false })),
      selecting: { levelOf: id => (controller.value!.tree.depthOf(id) ?? 0) + 1, isLeaf: id => controller.value!.tree.isLeaf(id) !== false,
        isVisible: id => navigation.value.contains(id), elementID },
      registerItem: (element, id) => { items.set(element, id); popup.connection()?.setItemAttributes(element, { id }) },
      unregisterItem: (element, id) => { if (items.get(element) === id) { items.delete(element); popup.connection()?.releaseItem(element, id) } },
      registerDisclosure: (element, id) => { disclosures.set(element, id); popup.connection()?.setDisclosureAttributes(element, id) },
      unregisterDisclosure: (element, id) => { if (disclosures.get(element) === id) disclosures.delete(element) },
    })
    expose({ get element() { return input.value ?? null }, focus(options?: FocusOptions) { if (alive && active.value) input.value?.focus(options) },
      requestClose: popup.requestClose,
      resolveSearch(request: TreeSelectSearchRequest, matches: readonly string[]): boolean { return alive && !!controller.value?.resolveSearch(request, matches).ok } })
    onBeforeUnmount(() => {
      alive = false; generation++; resetTask.cancel()
      try { controller.value?.dispose() } finally { controller.value = undefined; items.clear(); disclosures.clear() }
    })
    watch([() => props.nodes, () => props.disabledItems, () => props.selectionMode, () => props.policies, () => props.matches], () => { sourceStale = true; popup.rebuild() })
    watch([disabled, readonly], () => { if (controller.value) unwrap(controller.value.syncInteraction({ disabled: disabled.value, readOnly: readonly.value })) })
    watch([() => props.modelValue, () => props.expandedValues, () => props.highlightedValue, () => props.query, () => props.open, () => props.results], () => {
      if (!alive || !controller.value) return
      const supplied = values(), result = controller.value.syncControlledValues(supplied)
      if (!result.ok && result.error.code === 'tree-select-stale-results') {
        const { results: _stale, ...controls } = supplied
        unwrap(controller.value.syncControlledValues(controls))
      } else unwrap(result)
    }, { flush: 'post' })
    watch(hasSelectedLabel, popup.rebuild)
    const selected = computed(() => snapshot.value.selection), sourceIDs = computed(() => controller.value!.tree.preorder().ids)
    const submissionOptions = computed(() => [ ...(props.selectionMode === 'single' ? [h('option', { value: '', selected: selected.value.size === 0 })] : []),
      ...sourceIDs.value.map(id => h('option', { key: id, value: id, selected: selected.value.has(id) }, id)) ])
    // A ref needs the rendering owner, and Vue can evaluate a computed value before the render starts.
    const encoding = (): VNodeChild => h('select', { ref: (node: unknown) => { submission.value = typeof HTMLSelectElement !== 'undefined' && node instanceof HTMLSelectElement ? node : undefined },
      ...submissionProps.value, required: required.value, disabled: disabled.value, multiple: props.selectionMode === 'multiple',
      tabindex: -1, 'aria-hidden': 'true', style: visuallyHiddenInputStyle,
    }, submissionOptions.value)
    return (): VNodeChild => [h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, 'data-scope': 'tree-select', 'data-part': 'root', 'data-state': slot.value.open ? 'open' : 'closed',
      ...(display.value === undefined ? {} : { 'data-display': display.value }) }),
      { default: () => slots.default?.(slot.live) }), ...(participation.participating || props.name !== undefined || props.form !== undefined || required.value ? [encoding()] : [])]
  },
})
type RootProps<ID extends string> = TreeSelectRootProps<ID> & PublicProps & EmitsToProps<TreeSelectEmits<ID>>
type RootInstance<ID extends string> = InstanceType<DefineSetupFnComponent<TreeSelectRootProps<ID>, TreeSelectEmits<ID>, SlotsType<TreeSelectSlots<ID>>>> & TreeSelectExpose<ID>
export const TreeSelectRoot: new <const ID extends string = string>(props: RootProps<ID>) => Omit<RootInstance<ID>, '$props'> & { readonly $props: RootProps<ID> } = RootImplementation as unknown as new <const ID extends string = string>(props: RootProps<ID>) => Omit<RootInstance<ID>, '$props'> & { readonly $props: RootProps<ID> }

export const TreeSelectInput = /* @__PURE__ */ defineComponent({
  name: 'SectileTreeSelectInput', inheritAttrs: false, props: { asChild: { type: Boolean, default: false } },
  setup(props, { attrs, slots }) {
    const root = useRoot('TreeSelectInput'), server = inject(ssrContextKey, undefined) !== undefined, element = shallowRef<HTMLInputElement>()
    watch(element, () => root.setInputComposing(false))
    onBeforeUnmount(() => root.setInputComposing(false))
    return (): VNodeChild => h(Primitive, mergeProps(attrs, root.controlProps.value, {
    as: 'input', asChild: props.asChild, elementRef: (node: unknown) => { element.value = typeof HTMLInputElement !== 'undefined' && node instanceof HTMLInputElement ? node : undefined; root.registerInput(node) },
    id: attrs['id'] ?? root.controlProps.value['id'] ?? root.inputID, name: undefined, required: false, type: 'text', ...(server ? { value: root.state.value.query } : {}),
    onCompositionstart: () => root.setInputComposing(true), onCompositionend: () => root.setInputComposing(false),
    // The text input never carries native `required`: the hidden select owns submission validity.
    role: 'combobox', 'aria-autocomplete': 'list', ...overlayTriggerAttributes(root.overlay.active.value && root.overlay.open.value, { haspopup: 'tree', controls: root.overlay.controls.value }),
    'aria-required': root.required.value ? 'true' : undefined,
    'aria-activedescendant': element.value ? element.value.getAttribute('aria-activedescendant') ?? undefined
      : root.overlay.active.value && root.state.value.open && !root.state.value.pending && root.state.value.highlightedValue !== null ? root.elementID(root.state.value.highlightedValue) : undefined,
    ...(root.overlay.label.value === undefined ? {} : { 'aria-label': root.overlay.label.value }), disabled: root.state.value.disabled, readonly: root.state.value.readonly, 'data-scope': 'tree-select', 'data-part': 'input',
    ...(root.display.value === undefined ? {} : { 'data-display': root.display.value }),
  }), slots) },
})
export const TreeSelectValue = /* @__PURE__ */ defineComponent({
  name: 'SectileTreeSelectValue', inheritAttrs: false,
  props: { ...partProps, as: { ...partProps.as, default: 'span' } },
  slots: Object as SlotsType<{ default?: (state: TreeSelectValueSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TreeSelectValue')
    return (): VNodeChild => {
      const label = root.selectedLabel.value, visible = root.display.value === 'selection'
      return h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, hidden: !visible,
        'data-scope': 'tree-select', 'data-part': 'value', 'data-state': visible ? 'visible' : 'hidden' }),
      { default: () => slots.default?.({ label, visible }) ?? label })
    }
  },
})
export const TreeSelectContent = /* @__PURE__ */ defineComponent({
  name: 'SectileTreeSelectContent', inheritAttrs: false, props: partProps, slots: Object as SlotsType<TreeSelectSlots>,
  setup(props, { attrs, slots }) {
    const root = useRoot('TreeSelectContent'), { overlay } = root
    const selectionMode = computed(() => root.snapshot.value.selectionMode)
    const { present, elementRef, attributes } = useOverlayContent(overlay)
    return (): VNodeChild => overlay.unmountOnExit.value && !present.value ? null : h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild,
      elementRef: (node: unknown) => { elementRef(node) },
      role: 'tree', tabindex: -1, ...(overlay.label.value === undefined ? {} : { 'aria-label': overlay.label.value }), 'aria-busy': root.slot().pending,
      'aria-multiselectable': selectionMode.value === 'multiple' ? 'true' : undefined,
      ...attributes(),
    }), { default: () => slots.default?.(root.slot()) })
  },
})
export const TreeSelectItem: DefineSetupFnComponent<TreeSelectItemProps, {}, SlotsType<{ default?: (state: TreeViewItemSlotProps) => VNodeChild }>> = /* @__PURE__ */ createTreeItem('SectileTreeSelectItem', 'tree-select') as unknown as DefineSetupFnComponent<TreeSelectItemProps, {}, SlotsType<{ default?: (state: TreeViewItemSlotProps) => VNodeChild }>>
export const TreeSelectGroup = /* @__PURE__ */ createTreeGroup('SectileTreeSelectGroup', 'tree-select')
export const TreeSelectDisclosure = /* @__PURE__ */ createTreeDisclosure('SectileTreeSelectDisclosure', 'tree-select')
