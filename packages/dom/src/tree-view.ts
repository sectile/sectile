import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import type { Result, StableID } from '@sectile/core'
import { unwrap } from '@sectile/core/result'
import { tryCreateTree, type TreeNodeInput } from '@sectile/core/tree'
import {
  createTreeViewController as createCoreTreeViewController,
  type TreeViewChange,
  type TreeViewConfiguration as CoreTreeViewConfiguration,
  type TreeViewController as CoreTreeViewController,
  type TreeViewControllerOptions as CoreTreeViewControllerOptions,
  type TreeViewSelectionMode,
} from '@sectile/core/tree-view'
import type { HostAttributes } from './composite/composite-host.js'
import type { PageConfiguration } from './composite/reading-direction.js'
import {
  createPageTree,
  DOMTree,
  type PageTreeController,
  type TreeConnection,
  type TreeConnectionOptions,
  type TreeRowFacts,
  type TreeViewEffect,
} from './composite/tree-connection.js'
import type { KeyboardInput, ReadingDirection } from './interaction/keyboard.js'

export {
  toTreeViewEffect,
  toTreeViewEvent,
  type TreeViewEffect,
  type TreeViewItemAttributes,
  type TreeViewTransitionDetails,
} from './composite/tree-connection.js'
export {
  getDisclosureAccessibilityAttributes,
  type DisclosureAccessibilityAttributes,
  type DisclosureAccessibilityOptions,
} from './interaction/interaction.attributes.js'
export type { KeyboardInput } from './interaction/keyboard.js'
export type { TreeNodeInput } from '@sectile/core/tree'
export type { TreeViewControlledValues, TreeViewPolicies, TreeViewSelectionMode } from '@sectile/core/tree-view'
export type { TypeaheadOptions } from '@sectile/core/typeahead'

export type TreeViewValueChangeDetails<ID extends StableID = StableID> = TreeViewChange<readonly ID[]>
export type TreeViewExpandedValuesChangeDetails<ID extends StableID = StableID> = TreeViewChange<readonly ID[]>
export type TreeViewHighlightChangeDetails<ID extends StableID = StableID> = TreeViewChange<ID | null>

/** The rows of a tree, the rules for them and the reading direction, which the arrows follow. */
export interface TreeViewConfiguration<ID extends StableID = StableID> extends CoreTreeViewConfiguration<ID>, PageConfiguration {}

export interface TreeViewControllerOptions<ID extends StableID = StableID>
  extends CoreTreeViewControllerOptions<ID>, PageConfiguration {}

export type TreeViewControllerValueChangeHandler<ID extends StableID = StableID> = NonNullable<TreeViewControllerOptions<ID>['onValueChange']>
export type TreeViewControllerExpandedValuesChangeHandler<ID extends StableID = StableID> = NonNullable<TreeViewControllerOptions<ID>['onExpandedValuesChange']>
export type TreeViewControllerHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<TreeViewControllerOptions<ID>['onHighlightedValueChange']>

export interface TreeViewController<ID extends StableID = StableID>
  extends PageTreeController<ID, CoreTreeViewController<ID, KeyboardInput, TreeViewEffect<ID>>, CoreTreeViewConfiguration<ID>> {}

export interface TreeViewConnectionOptions<ID extends StableID = StableID>
  extends TreeConnectionOptions<ID, TreeViewController<ID>> {}

export type TreeViewConnectionTransitionHandler<ID extends StableID = StableID> = NonNullable<TreeViewConnectionOptions<ID>['onTransition']>
export type TreeViewConnectionUpdateHandler<ID extends StableID = StableID> = NonNullable<TreeViewConnectionOptions<ID>['onUpdate']>

export interface TreeViewConnection<ID extends StableID = StableID> extends TreeConnection<ID, CoreTreeViewConfiguration<ID>> {}

export type TreeViewOptions<ID extends StableID = StableID> =
  & Omit<TreeViewControllerOptions<ID>, 'tree'>
  & Omit<TreeViewConnectionOptions<ID>, 'controller'>
  & { readonly nodes: readonly TreeNodeInput<ID>[] }

export interface TreeViewRootAttributesOptions {
  readonly selectionMode: TreeViewSelectionMode
  readonly label?: string
  readonly direction?: ReadingDirection
  readonly disabled?: boolean
  /** Written as `data-readonly` for the page's styles: ARIA has no read-only state for a tree. */
  readonly readOnly?: boolean
  /** Whether the current item exists and can receive focus; otherwise the root is the Tab entry. */
  readonly currentAvailable: boolean
}

/** What a row shows. A row without children omits `aria-expanded`, and so does one that the tree does not have. */
export interface TreeViewItemAttributesOptions extends TreeRowFacts {
  readonly selected: boolean
  readonly current: boolean
  /** Whether the row cannot be used, by itself or because the whole tree is disabled. */
  readonly disabled: boolean
}

/** Accessibility attributes the tree-view connection projects on its root, for server rendering and hydration. */
export function getTreeViewRootAttributes(options: TreeViewRootAttributesOptions): HostAttributes {
  return Object.freeze({
    role: 'tree', 'aria-multiselectable': options.selectionMode === 'multiple' ? 'true' : undefined,
    'aria-label': options.label, 'aria-disabled': options.disabled === true ? 'true' : undefined,
    'data-readonly': options.readOnly === true ? '' : undefined, dir: options.direction,
    tabindex: options.disabled !== true && !options.currentAvailable ? 0 : -1,
  })
}

/** Accessibility attributes the tree-view connection projects on one item, for server rendering and hydration. */
export function getTreeViewItemAttributes(options: TreeViewItemAttributesOptions): HostAttributes {
  return Object.freeze({
    role: 'treeitem', 'aria-level': String(options.level), 'aria-selected': String(options.selected),
    'aria-expanded': options.leaf ? undefined : String(options.expanded),
    'aria-disabled': options.disabled ? 'true' : undefined,
    tabindex: options.current && !options.disabled ? 0 : -1,
  })
}

export function createTreeViewController<ID extends StableID>(
  options: TreeViewControllerOptions<ID>,
): Result<TreeViewController<ID>> {
  return createPageTree<ID, CoreTreeViewConfiguration<ID>, CoreTreeViewController<ID, KeyboardInput, TreeViewEffect<ID>>>(
    (host) => createCoreTreeViewController(options, host), options,
  )
}

/** Connects a tree to its elements. */
export function connectTreeView<ID extends StableID>(options: TreeViewConnectionOptions<ID>): TreeViewConnection<ID> {
  const { controller } = options
  return new DOMTree(options, {
    root: () => getTreeViewRootAttributes({
      selectionMode: controller.selectionMode, ...controller.getInteraction(), currentAvailable: false,
    }),
    item: (id, facts, state) => getTreeViewItemAttributes({
      ...facts, selected: state.selection.has(id), current: false,
      disabled: !controller.available(id) && (controller.getInteraction().disabled || controller.rows().contains(id)),
    }),
  })
}

export function createTreeView<ID extends StableID>(options: TreeViewOptions<ID>): FacadeConnection<TreeViewConnection<ID>> {
  return unwrap(tryCreateTreeView(options))
}

export function tryCreateTreeView<ID extends StableID>(
  options: TreeViewOptions<ID>,
): Result<FacadeConnection<TreeViewConnection<ID>>> {
  return createFacadeConnection(options, (connected: TreeViewOptions<ID>): Result<TreeViewConnection<ID>> => {
    const tree = tryCreateTree(connected.nodes)
    if (!tree.ok) return tree
    const controller = createTreeViewController({ ...connected, tree: tree.value })
    return controller.ok ? { ok: true, value: connectTreeView({ ...connected, controller: controller.value }) } : controller
  })
}
