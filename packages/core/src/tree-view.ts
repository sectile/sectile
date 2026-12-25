import { choiceEligibility } from './choice-controller.js'
import { sameStableIDOrder } from './identity.js'
import type { InteractionStateInput } from './interaction.js'
import {
  tryCreateTreeSelection,
  type TreeSelection,
  type TreeSelectionOptions,
} from './internal/composites/tree-selection.composite.js'
import {
  applyTreeViewCheckEvent,
  applyTreeViewEvent,
  reconcileTreeViewState,
  synchronizeTreeViewState,
  treeViewIntent,
  tryCreateTreeViewCheckState,
  tryCreateTreeViewState,
  visibleTreeViewRows,
  type TreeViewCommand,
  type TreeViewControlledParts,
  type TreeViewEvent,
  type TreeViewOwnerInput,
  type TreeViewPolicies,
  type TreeViewSelectionMode,
  type TreeViewState,
} from './internal/composites/tree-view.composite.js'
import type { CheckedValue } from './internal/state/checked.state.js'
import {
  createConfiguredController,
  type ConfiguredController,
  type ControlHost,
  type OwnedSearch,
  type OwnedValues,
  type OwnerPresence,
  type SearchedController,
} from './owned-controller.js'
import type { Result, StableID } from './shared.js'
import type { Sequence } from './structures/sequence.js'
import type { Tree } from './structures/tree.js'
import { createTypeaheadSession, tryCreateTypeahead, type TypeaheadOptions } from './typeahead.js'

export {
  applyTreeViewEvent,
  applyTreeViewCheckEvent,
  createTreeViewState,
  createTreeViewCheckState, tryCreateTreeViewCheckState, reconcileTreeViewState,
  treeViewIntent,
  type TreeViewCheckStateInput, type TreeViewControlledParts,
  type TreeViewCommand,
  type TreeViewEvent,
  type TreeViewPolicies,
  type TreeViewSelectionMode,
  type TreeViewState,
  type TreeViewStateInput,
  type TreeViewUpdate,
} from './internal/composites/tree-view.composite.js'

export { tryCreateTreeViewState } from './internal/composites/tree-view.composite.js'

export {
  createTreeSelection, tryCreateTreeSelection,
  type TreeSelection, type TreeSelectionOptions, type TreeSelectionUpdate,
} from './internal/composites/tree-selection.composite.js'

export interface TreeViewChange<Value> {
  readonly value: Value
  readonly previousValue: Value
}

/** The values that the owner of a tree may hold. */
export interface TreeViewValues<ID extends StableID = StableID> {
  readonly value?: readonly ID[]
  readonly expandedValues?: readonly ID[]
  readonly highlightedValue?: ID | null
}

export interface TreeViewValueOptions<ID extends StableID = StableID> extends TreeViewValues<ID> {
  readonly defaultValue?: readonly ID[]
  readonly defaultExpandedValues?: readonly ID[]
  readonly defaultHighlightedValue?: ID | null
  readonly onValueChange?: (change: TreeViewChange<readonly ID[]>) => void
  readonly onExpandedValuesChange?: (change: TreeViewChange<readonly ID[]>) => void
  readonly onHighlightedValueChange?: (change: TreeViewChange<ID | null>) => void
}

/** What the owner holds now. Each value is given exactly when the tree was created with it. */
export interface TreeViewControlledValues<ID extends StableID = StableID> extends TreeViewValues<ID>, OwnerPresence {}

/** The rows of a tree and how a person finds one by its name. */
export interface TreeRows<ID extends StableID = StableID> extends InteractionStateInput {
  readonly tree: Tree<ID>
  /** Finds one of the rows that are shown by the text that a person types. */
  readonly typeahead?: TypeaheadOptions<NoInfer<ID>>
}

/** The rows of a tree and the rules for them. */
export interface TreeViewConfiguration<ID extends StableID = StableID> extends TreeRows<ID> {
  /** Defaults to `single`. */
  readonly selectionMode?: TreeViewSelectionMode
  readonly policies?: TreeViewPolicies<NoInfer<ID>>
  /** Rows that take no focus, no choice and no change of their branch. */
  readonly disabledItems?: readonly NoInfer<ID>[]
}

export interface TreeViewControllerOptions<ID extends StableID = StableID>
  extends TreeViewConfiguration<ID>, TreeViewValueOptions<NoInfer<ID>> {}

/** The part that a tree and a tree with checkboxes have in common. */
export interface TreeController<ID extends StableID, Configuration, Input, Effect>
  extends ConfiguredController<Configuration, TreeViewState<ID>, TreeViewEvent<ID>, Input, Effect, TreeViewValues<ID>>,
    SearchedController<TreeViewEvent<ID>, Input> {
  readonly tree: Tree<ID>
  /** The rows that are shown now, in the order of the tree. */
  rows(): Sequence<ID>
  /** Whether a person may go to the row now: it is shown, not disabled, and the tree is not either. */
  available(id: ID): boolean
}

/** A tree without a screen. */
export interface TreeViewController<ID extends StableID, Input, Effect>
  extends TreeController<ID, TreeViewConfiguration<ID>, Input, Effect> {
  readonly selectionMode: TreeViewSelectionMode
}

export type TreeViewHost<ID extends StableID, Input, Effect> =
  ControlHost<Input, TreeViewEvent<ID>, TreeViewCommand<ID>, Effect, TreeViewState<ID>>

export function createTreeViewController<ID extends StableID, Input, Effect>(
  options: TreeViewControllerOptions<ID>,
  host: TreeViewHost<ID, Input, Effect>,
): Result<TreeViewController<ID, Input, Effect>> {
  const controlled = treeControlledParts(options), prepareSearch = createTreeSearch(options)
  const created = createConfiguredController({
    name: 'tree',
    prepare: (configuration: TreeViewConfiguration<ID>) => {
      const { tree } = configuration
      const eligible = choiceEligibility(tree.preorder(), configuration)
      if (!eligible.ok) return eligible
      const search = prepareSearch(configuration, eligible.value)
      if (!search.ok) return search
      const selectionMode = configuration.selectionMode ?? configuration.policies?.selectionMode ?? 'single'
      return { ok: true, value: {
        tree, search: search.value, policies: Object.freeze({ selectionMode, eligible: eligible.value }),
      } }
    },
    create: ({ tree, policies }) =>
      startTree(tree, options, (input) => tryCreateTreeViewState(tree, input, policies.selectionMode), policies),
    values: treeOwnedValues(controlled, options),
    apply: ({ tree, policies }, state: TreeViewState<ID>, event: TreeViewEvent<ID>) => applyTreeViewEvent(tree, state, event, policies),
    reconcile: ({ tree, policies }, previous, proposed) =>
      reconcileTreeViewState(tree, previous, proposed, controlled, policies.selectionMode),
    synchronize: ({ tree, policies }, state, values) =>
      withoutCommands(synchronizeTreeViewState(tree, state, treeOwnerInput(values), policies)),
    intent: treeViewIntent,
    search: ({ search }) => search,
  }, options, host)
  if (!created.ok) return created
  const { controller, setup } = created.value
  const rows = (): Sequence<ID> => visibleTreeViewRows(setup().tree, controller.getSnapshot().state)
  return { ok: true, value: Object.freeze({
    ...controller,
    get tree() { return setup().tree },
    get selectionMode() { return setup().policies.selectionMode },
    rows,
    available: (id: ID) => !controller.getInteraction().disabled && rows().contains(id) && setup().policies.eligible(id),
  }) }
}

/** The rows of a tree with checkboxes. Its values are the checked rows without children. */
export interface CheckboxTreeConfiguration<ID extends StableID = StableID> extends TreeRows<ID> {
  /** Rows whose checkbox cannot be changed. A person still goes to them and opens their branch. */
  readonly disabledItems?: readonly NoInfer<ID>[]
  /** Whether a disabled row disables the checkboxes in its branch too. Defaults to `subtree`. */
  readonly disabledPropagation?: NonNullable<TreeSelectionOptions<ID>['disabledPropagation']>
}

export interface CheckboxTreeControllerOptions<ID extends StableID = StableID>
  extends CheckboxTreeConfiguration<ID>, TreeViewValueOptions<NoInfer<ID>> {}

/** A tree with checkboxes without a screen. */
export interface CheckboxTreeController<ID extends StableID, Input, Effect>
  extends TreeController<ID, CheckboxTreeConfiguration<ID>, Input, Effect> {
  /** The state of a checkbox. A row with children counts the ones in its branch that can be changed. */
  getChecked(id: ID): CheckedValue | null
  /** Whether the checkbox of the row cannot be changed, or null for a row that the tree does not have. */
  isDisabled(id: ID): boolean | null
}

export function createCheckboxTreeController<ID extends StableID, Input, Effect>(
  options: CheckboxTreeControllerOptions<ID>,
  host: TreeViewHost<ID, Input, Effect>,
): Result<CheckboxTreeController<ID, Input, Effect>> {
  const controlled = treeControlledParts(options), prepareSearch = createTreeSearch(options)
  const created = createConfiguredController({
    name: 'checkbox tree',
    prepare: (configuration: CheckboxTreeConfiguration<ID>) => {
      const { tree, disabledItems, disabledPropagation } = configuration
      const checking = tryCreateTreeSelection(tree, {
        ...(disabledItems === undefined ? {} : { disabled: disabledItems }),
        ...(disabledPropagation === undefined ? {} : { disabledPropagation }),
      })
      if (!checking.ok) return checking
      const search = prepareSearch(configuration)
      return search.ok ? { ok: true, value: { tree, search: search.value, checking: checking.value } } : search
    },
    create: ({ tree, checking }) =>
      startTree(tree, options, (input) => tryCreateTreeViewCheckState(tree, checking, input), { checking }),
    values: treeOwnedValues(controlled, options),
    apply: ({ tree, checking }, state: TreeViewState<ID>, event: TreeViewEvent<ID>) =>
      applyTreeViewCheckEvent(tree, state, event, checkedBy(checking, state)),
    reconcile: ({ tree }, previous, proposed) => reconcileTreeViewState(tree, previous, proposed, controlled),
    synchronize: ({ tree, checking }, state, values) => withoutCommands(synchronizeTreeViewState(tree, state, {
      // Rows that are gone, or have children now, have no checkbox value of their own.
      selected: state.selection.selected.filter((id) => tree.isLeaf(id) === true),
      ...treeOwnerInput(values),
    }, { checking })),
    intent: treeViewIntent,
    search: ({ search }) => search,
  }, options, host)
  if (!created.ok) return created
  const { controller, setup } = created.value
  const checked = (): TreeSelection<ID> => checkedBy(setup().checking, controller.getSnapshot().state)
  const rows = (): Sequence<ID> => visibleTreeViewRows(setup().tree, controller.getSnapshot().state)
  return { ok: true, value: Object.freeze({
    ...controller,
    get tree() { return setup().tree },
    rows,
    available: (id: ID) => !controller.getInteraction().disabled && rows().contains(id),
    getChecked: (id: ID) => checked().getChecked(id),
    isDisabled: (id: ID) => setup().checking.isDisabled(id),
  }) }
}

/** What a person has typed goes on while the owner puts other rows and rules in place. */
function createTreeSearch<ID extends StableID>(
  { typeahead: first }: TreeRows<ID>,
): (rows: TreeRows<ID>, eligible?: (id: ID) => boolean) => Result<OwnedSearch<TreeViewState<ID>, TreeViewEvent<ID>> | undefined> {
  const session = first?.session ?? createTypeaheadSession()
  return ({ tree, typeahead }, eligible) => {
    if (typeahead === undefined) return { ok: true, value: undefined }
    const created = tryCreateTypeahead<ID>({ ...typeahead, session: typeahead.session ?? session })
    if (!created.ok) return created
    const { type, end } = created.value
    return { ok: true, value: {
      type: (key, state) => {
        const found = type(key, { items: visibleTreeViewRows(tree, state), current: state.cursor.current, eligible })
        return found?.ok === true ? { ok: true, value: { type: 'focus', id: found.value } } : found
      },
      end,
    } }
  }
}

/** Brings the live checkboxes to the values of the state, which stays the only owner of them. */
function checkedBy<ID extends StableID>(checking: TreeSelection<ID>, state: TreeViewState<ID>): TreeSelection<ID> {
  checking.accept(state.selection)
  return checking
}

function treeControlledParts<ID extends StableID>(options: TreeViewValues<ID>): Required<TreeViewControlledParts> {
  return {
    selection: options.value !== undefined,
    expansion: options.expandedValues !== undefined,
    cursor: options.highlightedValue !== undefined,
  }
}

interface TreeStart<ID extends StableID> {
  readonly selected: readonly ID[]
  readonly expanded: readonly ID[]
  readonly current: ID | null
}

/** The state of the first values. A cursor in a branch that is closed goes where it would if the owner closed the branch. */
function startTree<ID extends StableID>(
  tree: Tree<ID>,
  options: TreeViewValueOptions<ID>,
  create: (start: TreeStart<ID>) => Result<TreeViewState<ID>>,
  policies: Parameters<typeof synchronizeTreeViewState<ID>>[3],
): Result<TreeViewState<ID>> {
  const { defaultValue = [], defaultExpandedValues = [], defaultHighlightedValue = null } = options
  const { value: selected = defaultValue, expandedValues: expanded = defaultExpandedValues } = options
  const { highlightedValue: current = defaultHighlightedValue } = options
  const created = create({ selected, expanded, current })
  if (created.ok || created.error.code !== 'tree-view-cursor-hidden') return created
  const base = create({ selected, expanded, current: null })
  return base.ok ? synchronizeTreeViewState(tree, base.value, { selected, current }, policies) : base
}

function treeOwnedValues<ID extends StableID>(
  controlled: Required<TreeViewControlledParts>,
  options: TreeViewValueOptions<ID>,
): OwnedValues<TreeViewState<ID>, TreeViewValues<ID>> {
  return {
    value: {
      controlled: controlled.selection,
      read: (state) => state.selection.selected,
      same: sameStableIDOrder,
      notify: (value, previousValue) => { options.onValueChange?.(Object.freeze({ value, previousValue })) },
    },
    expandedValues: {
      controlled: controlled.expansion,
      read: (state) => state.expansion.ids,
      same: sameStableIDOrder,
      notify: (value, previousValue) => { options.onExpandedValuesChange?.(Object.freeze({ value, previousValue })) },
    },
    highlightedValue: {
      controlled: controlled.cursor,
      yields: true,
      read: (state) => state.cursor.current,
      notify: (value, previousValue) => { options.onHighlightedValueChange?.(Object.freeze({ value, previousValue })) },
    },
  }
}

function treeOwnerInput<ID extends StableID>(values: TreeViewControlledValues<ID>): TreeViewOwnerInput<ID> {
  const { value, expandedValues, highlightedValue, focused } = values
  return {
    ...(value === undefined ? {} : { selected: value }),
    ...(expandedValues === undefined ? {} : { expanded: expandedValues }),
    ...(highlightedValue === undefined ? {} : { current: highlightedValue }),
    ...(focused === undefined ? {} : { focused }),
  }
}

/** An owner that changes a tree gets no command: the control has nothing to do but to show the new state. */
function withoutCommands<ID extends StableID>(
  state: Result<TreeViewState<ID>>,
): Result<{ readonly state: TreeViewState<ID>; readonly commands: readonly TreeViewCommand<ID>[] }> {
  return state.ok ? { ok: true, value: { state: state.value, commands: [] } } : state
}
