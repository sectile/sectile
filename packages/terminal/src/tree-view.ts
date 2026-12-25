import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { tryCreateTree, type Tree, type TreeNodeInput } from '@sectile/core/tree'
import {
  createTreeViewController as createCoreTreeViewController,
  type TreeViewChange,
  type TreeViewCommand,
  type TreeViewConfiguration,
  type TreeViewControlledValues,
  type TreeViewController as CoreTreeViewController,
  type TreeViewControllerOptions,
  type TreeViewEvent,
  type TreeViewState,
} from '@sectile/core/tree-view'
import { printableText, unsupportedKey } from './choice/terminal-choice.js'
import {
  TerminalConfiguredControl,
  type TerminalConfiguredConnection,
  type TerminalControlOptions,
  type TerminalTransitionDetails,
} from './composite/terminal-control.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type KeyboardInput = TerminalKeyboardInput
export type {
  TreeViewConfiguration,
  TreeViewControlledValues,
  TreeViewControllerOptions,
  TreeViewSelectionMode,
} from '@sectile/core/tree-view'
export type { TypeaheadOptions } from '@sectile/core/typeahead'

export interface TreeViewEffect<ID extends StableID = StableID> {
  readonly type: 'move-highlight'
  readonly id: ID
}

export type TreeViewValueChangeDetails<ID extends StableID = StableID> = TreeViewChange<readonly ID[]>
export type TreeViewExpandedValuesChangeDetails<ID extends StableID = StableID> = TreeViewChange<readonly ID[]>
export type TreeViewHighlightChangeDetails<ID extends StableID = StableID> = TreeViewChange<ID | null>

export type TreeViewControllerValueChangeHandler<ID extends StableID = StableID> = NonNullable<TreeViewControllerOptions<ID>['onValueChange']>
export type TreeViewControllerExpandedValuesChangeHandler<ID extends StableID = StableID> = NonNullable<TreeViewControllerOptions<ID>['onExpandedValuesChange']>
export type TreeViewControllerHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<TreeViewControllerOptions<ID>['onHighlightedValueChange']>

export interface TreeViewController<ID extends StableID = StableID>
  extends CoreTreeViewController<ID, KeyboardInput, TreeViewEffect<ID>> {}

export interface TreeViewTransitionDetails<ID extends StableID = StableID>
  extends TerminalTransitionDetails<TreeViewEvent<ID>, TreeViewState<ID>, TreeViewEffect<ID>> {}

export interface TreeViewConnectionOptions<ID extends StableID = StableID>
  extends TerminalControlOptions<TreeViewEvent<ID>, TreeViewState<ID>, TreeViewEffect<ID>, TreeViewController<ID>> {}

export type TreeViewConnectionTransitionHandler<ID extends StableID = StableID> = NonNullable<TreeViewConnectionOptions<ID>['onTransition']>
export type TreeViewConnectionUpdateHandler<ID extends StableID = StableID> = NonNullable<TreeViewConnectionOptions<ID>['onUpdate']>

export interface TreeViewConnection<ID extends StableID = StableID>
  extends TerminalConfiguredConnection<TreeViewEvent<ID>, TreeViewState<ID>, TreeViewConfiguration<ID>, TreeViewControlledValues<ID>> {
  readonly tree: Tree<ID>
}

export type TreeViewOptions<ID extends StableID = StableID> =
  & Omit<TreeViewControllerOptions<ID>, 'tree'>
  & Omit<TreeViewConnectionOptions<ID>, 'controller'>
  & { readonly nodes: readonly TreeNodeInput<ID>[] }

export function createTreeViewController<ID extends StableID>(
  options: TreeViewControllerOptions<ID>,
): Result<TreeViewController<ID>> {
  return createCoreTreeViewController<ID, KeyboardInput, TreeViewEffect<ID>>(options, {
    toEvent: (input) => toTreeViewEvent<ID>(input),
    toEffect: toTreeViewEffect,
    toText: printableText,
    unsupported: unsupportedKey,
  })
}

/** Connects a tree to the keys of a terminal. */
export function connectTreeView<ID extends StableID>(options: TreeViewConnectionOptions<ID>): TreeViewConnection<ID> {
  return new TerminalTreeView(options, (input) => toTreeViewEvent<ID>(input))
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

export function toTreeViewEvent<ID extends StableID = StableID>(input: KeyboardInput): Extract<TreeViewEvent<ID>, string> | null {
  if (input.altKey === true || input.ctrlKey === true) return null
  if (input.key === 'down') return 'next'
  if (input.key === 'up') return 'previous'
  if (input.key === 'home') return 'first'
  if (input.key === 'end') return 'last'
  if (input.key === 'right') return 'right'
  if (input.key === 'left') return 'left'
  if (input.key === 'space') return 'toggle-select'
  return null
}

export function toTreeViewEffect<ID extends StableID>(command: TreeViewCommand<ID>): TreeViewEffect<ID> {
  return Object.freeze({ type: 'move-highlight', id: command.id })
}

class TerminalTreeView<ID extends StableID> extends TerminalConfiguredControl<
  TreeViewEvent<ID>, TreeViewState<ID>, TreeViewEffect<ID>, TreeViewConfiguration<ID>, TreeViewControlledValues<ID>, TreeViewController<ID>
> implements TreeViewConnection<ID> {
  public get tree(): Tree<ID> { return this.controller.tree }
}
