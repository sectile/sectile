import { computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, provide, shallowRef, ssrContextKey, useId, watch,
  type ComputedRef, type DefineSetupFnComponent, type PropType, type ShallowRef, type SlotsType, type VNodeChild } from 'vue'
import { tryCreateTree, type TreeNodeInput } from '@sectile/core/tree'
import { okResult } from '@sectile/core/result'
import type { TreeSelectResults, TreeSelectSearchRequest, TreeSelectPolicies, TreeSelectState } from '@sectile/core/tree-select'
import { connectTreeSelect, createTreeSelectController, type PopupOpenChangeRequestDetails, type TreeSelectConfiguration, type TreeSelectConnection,
  type TreeSelectController, type TreeSelectControlledValues } from '@sectile/dom/tree-select'
import { getTreeViewItemAttributes } from '@sectile/dom/tree-view'
import { stableIDElementToken } from '@sectile/dom/identity'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { anchoredPopupProps } from './internal/position-options.js'
import { overlayTriggerAttributes, useOverlayContent, type OverlayContext, type OverlayRootEmit } from './overlay/overlay-root.js'
import { choicePopupEmits, type ChoicePopupOpenChangeRequestHandler, type ChoicePopupRootExpose, type ChoicePopupRootProps } from './overlay/popup-choice.js'
import { listPopupOperations, useEditableChoicePopup, type EditableChoicePopup } from './overlay/popup-editable.js'
import { useNextTickTask } from './internal/scheduled-task.js'
import { captureCollectionSlot, expect, keepIDs, useAccepted } from './internal/collection.js'
import {
  sameSelectionValue, selectionValue, selectionValueProp,
  type SelectionMode, type SelectionValue, type TypedInstance, type TypedProps,
} from './internal/selection-value.js'
import { givenValue, keepNodes, keepRules, useOwnedControl } from './internal/composite-control.js'
import { createElementRegistry } from './internal/element-connection.js'
import { ownedTextValue, type TextModelModifiers } from './internal/owned-text.js'
import { createTreeGroup, createTreeItem, createTreeDisclosure, ownedTreeValues, provideTreeParts, treeRowPlace, treeSlotAccess } from './internal/tree-parts.js'
import { hiddenSelectSubmissionCapabilities, provideFormControlOwner, useCompositeFormControl, useFormControlFlags, useFormSubmissionProps } from './form/control.js'
import { joinDescriptions } from './internal/descriptions.js'
import { withSubmission } from './internal/template-scope.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import type { TreeViewGroupProps, TreeViewItemSlotProps, TreeViewPartProps } from './tree-view.js'

export type { TextModelModifiers } from './internal/owned-text.js'
export type { SelectionValue } from './internal/selection-value.js'
export type { TreeSelectSearchRequest, TreeSelectPolicies } from '@sectile/core/tree-select'
export type { LayerCloseReason, PopupOpenChangeRequestDetails } from '@sectile/dom/dialog'
/** For an owner of the open state that opens from input of its own, which asks like any other. */
export { requestOpenChange } from '@sectile/dom/dialog'
export type TreeSelectOpenChangeRequestHandler = ChoicePopupOpenChangeRequestHandler
export type TreeSelectSelectionMode = SelectionMode
export interface TreeSelectRootProps<ID extends string = string, Mode extends TreeSelectSelectionMode = TreeSelectSelectionMode> extends TreeViewPartProps, ChoicePopupRootProps {
  /**
   * New nodes keep the query and the part of its answer that is still there, and ask for nothing. An owner that searches
   * its own nodes gives {@link matches}, or answers the same request again.
   */
  readonly nodes: readonly TreeNodeInput<ID>[]
  /** Whether one node can be chosen or several. Defaults to `single`. */
  readonly selectionMode?: Mode
  /**
   * The chosen node or null, and a list for a choice of several. A value whose node is not there yet shows as not chosen
   * and stays, until a person chooses another single one.
   */
  readonly modelValue?: SelectionValue<Mode, NoInfer<ID>>; readonly defaultValue?: SelectionValue<Mode, NoInfer<ID>>
  /** The text for what is chosen. It is not asked while nothing is. */
  readonly selectedLabel?: (selected: NonNullable<SelectionValue<Mode, NoInfer<ID>>>) => string | null
  readonly expandedValues?: readonly NoInfer<ID>[]; readonly defaultExpandedValues?: readonly NoInfer<ID>[]
  readonly highlightedValue?: NoInfer<ID> | null; readonly defaultHighlightedValue?: NoInfer<ID> | null
  /** The text in the input, which is the query of a search. */
  readonly inputValue?: string; readonly defaultInputValue?: string; readonly inputValueModifiers?: Pick<TextModelModifiers, 'trim'>
  /**
   * The nodes that match the text, from an owner that finds them as the text changes. It is not asked by `search`. One
   * that has to wait for them uses `results`.
   */
  readonly matches?: readonly NoInfer<ID>[]
  /** The answer to a request of `search`. An answer to an older request changes nothing. */
  readonly results?: TreeSelectControlledValues<NoInfer<ID>>['results']
  /** A new function in `policies` is asked for every node, so keep the same one while its answers stay the same. */
  readonly disabledItems?: readonly NoInfer<ID>[]; readonly policies?: TreeSelectPolicies<NoInfer<ID>>
  readonly disabled?: boolean; readonly?: boolean; readonly label?: string
  readonly name?: string; readonly form?: string; readonly required?: boolean
}
export interface TreeSelectRootSlotProps<ID extends string = string, Mode extends TreeSelectSelectionMode = TreeSelectSelectionMode> {
  readonly value: SelectionValue<Mode, ID>; readonly expandedValues: readonly ID[]; readonly highlightedValue: ID | null
  readonly inputValue: string; readonly open: boolean; readonly pending: boolean; readonly disabled: boolean; readonly: boolean
  readonly request: TreeSelectSearchRequest
  getChildren(parent: ID | null): readonly ID[]
  isBranch(id: ID): boolean
}
export type TreeSelectEmits<ID extends string = string, Mode extends TreeSelectSelectionMode = TreeSelectSelectionMode> = {
  'update:modelValue': [value: SelectionValue<Mode, NoInfer<ID>>]; 'update:expandedValues': [value: readonly NoInfer<ID>[]]
  'update:highlightedValue': [value: NoInfer<ID> | null]; 'update:inputValue': [value: string]; 'update:open': [open: boolean]
  openChangeRequest: [details: PopupOpenChangeRequestDetails]; afterClose: []; search: [request: TreeSelectSearchRequest]
}
export interface TreeSelectSlots<ID extends string = string, Mode extends TreeSelectSelectionMode = TreeSelectSelectionMode> {
  default?: (state: TreeSelectRootSlotProps<ID, Mode>) => VNodeChild
}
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
  readonly multiple: ComputedRef<boolean>
  readonly inputID: string; readonly overlay: OverlayContext
  readonly controlProps: ComputedRef<Readonly<Record<string, unknown>>>
  readonly required: ComputedRef<boolean>
  readonly selectedLabel: ComputedRef<string | null>
  readonly display: ComputedRef<'selection' | 'query' | undefined>
  registerInput(element: unknown): void
  /** A person is done with the text of the input. */
  finishInput(): void
  elementID(id: string): string
}
function matchedIDs(results: NonNullable<TreeSelectControlledValues<string>['matches']>): readonly string[] {
  return Array.isArray(results) ? results as readonly string[] : (results as TreeSelectResults<string>).matches
}
const key = /* @__PURE__ */ Symbol('SectileTreeSelect')
const empty: readonly string[] = /* @__PURE__ */ Object.freeze([])
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } }
function useRoot(name: string): Context { const root = inject<Context>(key); if (!root) throw new TypeError(`${name} must be used inside TreeSelectRoot.`); return root }

const RootImplementation = /* @__PURE__ */ defineComponent({
  name: 'SectileTreeSelectRoot', inheritAttrs: false,
  props: {
    nodes: { type: Array as PropType<readonly TreeNodeInput<string>[]>, required: true }, selectionMode: { type: String as PropType<TreeSelectSelectionMode>, default: 'single' },
    modelValue: selectionValueProp, defaultValue: selectionValueProp,
    selectedLabel: { type: Function as PropType<TreeSelectRootProps['selectedLabel']>, default: undefined },
    expandedValues: { type: Array as PropType<readonly string[]>, default: undefined }, defaultExpandedValues: { type: Array as PropType<readonly string[]>, default: () => empty },
    highlightedValue: { type: String as PropType<string | null>, default: undefined }, defaultHighlightedValue: { type: String as PropType<string | null>, default: null },
    inputValue: { type: String, default: undefined }, defaultInputValue: { type: String, default: '' },
    inputValueModifiers: { type: Object as PropType<Pick<TextModelModifiers, 'trim'>>, default: undefined },
    ...anchoredPopupProps, unmountOnExit: { type: Boolean, default: false },
    matches: { type: Array as PropType<readonly string[]>, default: undefined }, results: { type: Object as PropType<TreeSelectControlledValues<string>['results']>, default: undefined },
    disabledItems: { type: Array as PropType<readonly string[]>, default: () => empty }, policies: { type: Object as PropType<TreeSelectPolicies<string>>, default: undefined },
    disabled: { type: Boolean, default: undefined }, readonly: { type: Boolean, default: undefined }, required: { type: Boolean, default: undefined },
    label: String, name: String, form: String,
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_value: SelectionValue): boolean => true, 'update:expandedValues': (_value: readonly string[]): boolean => true,
    'update:highlightedValue': (_value: string | null): boolean => true, 'update:inputValue': (_value: string): boolean => true,
    ...choicePopupEmits, search: (_request: TreeSelectSearchRequest): boolean => true },
  slots: Object as SlotsType<TreeSelectSlots>,
  setup(props, { attrs, emit, slots, expose }) {
    type State = TreeSelectState<string>
    type Configuration = TreeSelectConfiguration<string>
    type Values = TreeSelectControlledValues<string>
    const input = shallowRef<HTMLInputElement>(), submission = shallowRef<HTMLSelectElement>()
    const flags = useFormControlFlags(props)
    const disabled = computed(() => flags.value.disabled), readonly = computed(() => flags.value.readonly)
    const required = computed(() => flags.value.required)
    const inputID = `sectile-tree-select-${useId()}`

    /** Whether the overlay root passes the open state on, after what else an attached popup takes over first. */
    let opening = false
    /** Whether the connection has not been given the rows yet. */
    let unfilled = false
    const editing = shallowRef(false)
    const popup: EditableChoicePopup<TreeSelectConnection<string>> = useEditableChoicePopup<TreeSelectConnection<string>>({
      ...listPopupOperations,
      scope: 'tree-select', disabled: () => disabled.value,
      connect: (list) => {
        if (input.value === undefined) return undefined
        unfilled = true
        return connectTreeSelect({ ...list, controller, input: input.value, getItemElementID: elementID, onUpdate: popup.update,
          onInputEditingChange: (value) => { editing.value = value } })
      },
      syncOpen: () => {
        opening = true
        try { control.update() } finally { opening = false }
        return okResult(undefined)
      },
      publish: () => {
        if (!unfilled) return
        unfilled = false
        items.refresh(); disclosures.refresh()
      },
    }, props as typeof props & { readonly disabled: boolean }, emit as unknown as OverlayRootEmit)
    const { active, open } = popup.context
    const elementID = (id: string): string => `${popup.context.contentID}-${stableIDElementToken(id)}`

    const nodes = computed<readonly TreeNodeInput<string>[]>((previous) => keepNodes(previous, props.nodes))
    const tree = useAccepted(() => expect(tryCreateTree(nodes.value)))
    const disabledItems = computed<readonly string[]>((previous) => keepIDs(previous, props.disabledItems.filter((id) => tree.value.has(id))))
    const policies = computed<TreeSelectPolicies<string> | undefined>((previous) => keepRules(previous, props.policies))
    const matches = computed<readonly string[] | undefined>((previous) => props.matches === undefined ? undefined : keepIDs(previous, props.matches))
    const initialOpen = props.defaultOpen, controlledOpen = props.open !== undefined
    const inputValue = ownedTextValue<State, Configuration>({
      name: ['TreeSelectRoot', 'inputValue'], read: () => props.inputValue, modifiers: () => props.inputValueModifiers,
      element: () => input.value, initial: props.defaultInputValue, kept: ({ request }) => request.query,
      tell: (text) => { emit('update:inputValue', text) }, awaitAnswer: () => { control.awaitAnswer() },
    })
    let givenText: string | undefined
    // The controller also serves SSR and outlives the connection of the input to it.
    const control = useOwnedControl<State, Configuration, Values, TreeSelectController<string>, TreeSelectConnection<string>>({
      configuration: computed<Configuration>(() => ({
        tree: tree.value, selectionMode: props.selectionMode, disabledItems: disabledItems.value, disabled: disabled.value, readOnly: readonly.value,
        ...(policies.value === undefined ? {} : { policies: policies.value }),
      })),
      values: {
        ...ownedTreeValues<State, Configuration, TreeSelectSelectionMode>('TreeSelectRoot', props, {
          emit, mode: () => props.selectionMode, current: (state) => state.view.cursor.current,
        }),
        // The results are read after the text that they answer.
        inputValue: { ...inputValue, take: (update) => givenText = inputValue.take(update) },
        open: {
          controlled: controlledOpen, source: computed(() => props.open),
          take: ({ state }) => state === null ? props.open ?? initialOpen
            : !controlledOpen ? undefined : popup.attached() && !opening ? state.open : props.open,
          // The overlay root hears of it, together with what the person did.
          hear: () => {},
        },
        // An answer to an older request came too late, and rows may come later than an answer that names them.
        results: givenValue(computed(() => props.results), ({ request, results }, { next, state }) =>
          state === null || request !== state.request || (givenText ?? request.query) !== request.query ? undefined
            : { request, results: matchedIDs(results).filter((id) => next.tree.has(id)) }),
        matches: givenValue(matches, (ids, { next }) => ids.filter((id) => next.tree.has(id))),
      },
      create: (options) => createTreeSelectController({
        ...options, onOpenChangeRequest: popup.overlay.openChange.request, onOpenChange: popup.overlay.openChange.change,
        // An owner that finds the rows itself is asked for nothing.
        onSearch: (request) => { if (props.matches === undefined) emit('search', request) },
      }),
      connection: () => popup.connection(),
    })
    const { controller, configuration, state: accepted } = control
    // An owner that finds the rows itself has them ready once it has heard of the text.
    watch(() => accepted.value.pending && matches.value !== undefined, (due) => { if (due) control.update() })

    const selectedIDs = computed<readonly string[]>((previous) => keepIDs(previous, accepted.value.selection.selected))
    const value = computed(() => selectionValue(selectedIDs.value, accepted.value.selectionMode))
    const selectedLabel = computed(() => value.value === null || selectedIDs.value.length === 0 ? null : props.selectedLabel?.(value.value) || null)
    const display = computed(() => props.selectedLabel === undefined ? undefined
      : !open.value && !editing.value && selectedLabel.value !== null ? 'selection' : 'query')
    const shownTree = computed(() => accepted.value.results?.tree ?? configuration.value.tree)
    const shownBranches = computed(() => accepted.value.view.expansion)
    const shownRows = computed(() => shownTree.value.visible(shownBranches.value))
    const pending = computed(() => accepted.value.pending)
    const access = treeSlotAccess(() => shownTree.value)
    const state = computed<TreeSelectRootSlotProps>(() => ({ value: value.value, expandedValues: accepted.value.view.expansion.ids,
      highlightedValue: accepted.value.view.cursor.current, inputValue: accepted.value.request.query, open: open.value, pending: accepted.value.pending,
      request: accepted.value.request, disabled: disabled.value || !active.value, readonly: readonly.value, ...access }))
    const slot = captureCollectionSlot(() => state.value)
    const resetTask = useNextTickTask(() => { popup.reset(initialOpen, control.reset) })
    const submissionProps = useFormSubmissionProps({ element: submission, capabilities: hiddenSelectSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({ root: input, focusTarget: input, validationTarget: submission, labelMode: 'for',
      submissions: [{ element: submission, capabilities: hiddenSelectSubmissionCapabilities }],
      getValue: () => value.value, isValueEqual: sameSelectionValue,
      reset: resetTask.schedule,
    })
    provideFormControlOwner()
    provide<Context>(key, { state, slot: () => slot.live, multiple: computed(() => accepted.value.selectionMode === 'multiple'), inputID, overlay: popup.context,
      elementID, controlProps: participation.controlProps, required, selectedLabel, display,
      registerInput: node => { const next = typeof HTMLInputElement !== 'undefined' && node instanceof HTMLInputElement ? node : undefined; if (input.value !== next) { input.value = next; popup.replaceInput() } },
      finishInput: inputValue.finish,
    })
    const items = createElementRegistry(() => popup.connection(), (connection, element, id) => { connection.setItemAttributes(element, { id }) },
      (connection, element, id) => { connection.releaseItem(element, id) })
    const disclosures = createElementRegistry(() => popup.connection(), (connection, element, id) => { connection.setDisclosureAttributes(element, id) },
      (connection, element, id) => { connection.releaseDisclosure(element, id) })
    provideTreeParts({
      scope: 'tree-select', state, slot: () => slot.value, items, disclosures,
      isDisabled: (id) => { void configuration.value; return pending.value || controller.isDisabled(id) !== false },
      itemAttributes: (id, { selected, expanded, disabled }) => ({
        ...getTreeViewItemAttributes({ ...treeRowPlace(configuration.value.tree, id), selected, expanded, disabled, current: false }),
        id: elementID(id), hidden: !shownRows.value.contains(id),
      }),
    })
    expose({
      get element() { return input.value ?? null },
      focus(options?: FocusOptions) { if (active.value) input.value?.focus(options) },
      requestClose: popup.requestClose,
      // An answer counts also while the component is kept alive without being shown.
      resolveSearch(request: TreeSelectSearchRequest, matches: readonly string[]): boolean {
        const { ok } = controller.resolveSearch(request, matches)
        if (ok) popup.connection()?.render()
        return ok
      },
    })
    onBeforeUnmount(() => { controller.dispose() })
    const selected = computed(() => accepted.value.selection), sourceIDs = computed(() => configuration.value.tree.preorder().ids)
    const submissionOptions = computed(() => [ ...(props.selectionMode === 'single' ? [h('option', { value: '', selected: selected.value.size === 0 })] : []),
      ...sourceIDs.value.map(id => h('option', { key: id, value: id, selected: selected.value.has(id) }, id)) ])
    // A ref needs the rendering owner, and Vue can evaluate a computed value before the render starts.
    const encoding = () => h('select', { ref: (node: unknown) => { submission.value = typeof HTMLSelectElement !== 'undefined' && node instanceof HTMLSelectElement ? node : undefined },
      ...submissionProps.value, required: required.value, disabled: disabled.value, multiple: props.selectionMode === 'multiple',
      tabindex: -1, 'aria-hidden': 'true', style: visuallyHiddenInputStyle,
    }, submissionOptions.value)
    return (): VNodeChild => withSubmission(h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, 'data-scope': 'tree-select', 'data-part': 'root', 'data-state': slot.value.open ? 'open' : 'closed',
      ...(display.value === undefined ? {} : { 'data-display': display.value }) }),
      { default: () => slots.default?.(slot.live) }), ...(participation.participating || props.name !== undefined || props.form !== undefined || required.value ? [encoding()] : []))
  },
})
type RootComponent = new <const ID extends string = string, Mode extends TreeSelectSelectionMode = 'single'>(props: TypedProps<TreeSelectRootProps<ID, Mode>, TreeSelectEmits<ID, Mode>>) =>
  TypedInstance<TreeSelectRootProps<ID, Mode>, TreeSelectEmits<ID, Mode>, TreeSelectSlots<ID, Mode>, TreeSelectExpose<ID>>
export const TreeSelectRoot: RootComponent = RootImplementation as unknown as RootComponent

export const TreeSelectInput = /* @__PURE__ */ defineComponent({
  name: 'SectileTreeSelectInput', inheritAttrs: false, props: { asChild: { type: Boolean, default: false } },
  setup(props, { attrs, slots }) {
    const root = useRoot('TreeSelectInput'), server = inject(ssrContextKey, undefined) !== undefined, element = shallowRef<HTMLInputElement>()
    return (): VNodeChild => h(Primitive, mergeProps(attrs, root.controlProps.value, {
    as: 'input', asChild: props.asChild, elementRef: (node: unknown) => { element.value = typeof HTMLInputElement !== 'undefined' && node instanceof HTMLInputElement ? node : undefined; root.registerInput(node) },
    id: attrs['id'] ?? root.controlProps.value['id'] ?? root.inputID, name: undefined, required: false, type: 'text', ...(server ? { value: root.state.value.inputValue } : {}),
    // The text input never carries native `required`: the hidden select owns submission validity.
    role: 'combobox', 'aria-autocomplete': 'list', ...overlayTriggerAttributes(root.overlay.active.value && root.overlay.open.value, { haspopup: 'tree', controls: root.overlay.controls.value }),
    'aria-describedby': joinDescriptions(attrs['aria-describedby'], root.controlProps.value['aria-describedby']),
    'aria-required': root.required.value ? 'true' : undefined,
    'aria-activedescendant': element.value ? element.value.getAttribute('aria-activedescendant') ?? undefined
      : root.overlay.active.value && root.state.value.open && !root.state.value.pending && root.state.value.highlightedValue !== null ? root.elementID(root.state.value.highlightedValue) : undefined,
    ...(root.overlay.label.value === undefined ? {} : { 'aria-label': root.overlay.label.value }), disabled: root.state.value.disabled, readonly: root.state.value.readonly, onChange: root.finishInput, 'data-scope': 'tree-select', 'data-part': 'input',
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
    const { mounted, elementRef, attributes } = useOverlayContent(overlay)
    return (): VNodeChild => !mounted.value ? null : h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild,
      elementRef: (node: unknown) => { elementRef(node) },
      role: 'tree', tabindex: -1, ...(overlay.label.value === undefined ? {} : { 'aria-label': overlay.label.value }), 'aria-busy': root.slot().pending,
      'aria-multiselectable': root.multiple.value ? 'true' : undefined,
      ...attributes(),
    }), { default: () => slots.default?.(root.slot()) })
  },
})
export const TreeSelectItem: DefineSetupFnComponent<TreeSelectItemProps, {}, SlotsType<{ default?: (state: TreeViewItemSlotProps) => VNodeChild }>> = /* @__PURE__ */ createTreeItem('SectileTreeSelectItem', 'tree-select') as unknown as DefineSetupFnComponent<TreeSelectItemProps, {}, SlotsType<{ default?: (state: TreeViewItemSlotProps) => VNodeChild }>>
export const TreeSelectGroup = /* @__PURE__ */ createTreeGroup('SectileTreeSelectGroup', 'tree-select')
export const TreeSelectDisclosure = /* @__PURE__ */ createTreeDisclosure('SectileTreeSelectDisclosure', 'tree-select')
