import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import type { Result, StableID } from '@sectile/core'
import type { CheckboxValue } from '@sectile/core/checkbox'
import { unwrap } from '@sectile/core/result'
import { tryCreateTree, type TreeNodeInput } from '@sectile/core/tree'
import {
  createCheckboxTreeController as createCoreCheckboxTreeController,
  type CheckboxTreeConfiguration as CoreCheckboxTreeConfiguration,
  type CheckboxTreeController as CoreCheckboxTreeController,
  type CheckboxTreeControllerOptions as CoreCheckboxTreeControllerOptions,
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
import type { KeyboardInput } from './interaction/keyboard.js'
import { getTreeViewRootAttributes } from './tree-view.js'

export type { TreeNodeInput } from '@sectile/core/tree'
export type { TypeaheadOptions } from '@sectile/core/typeahead'

/** The rows of a tree with checkboxes, the rules for them and the reading direction, which the arrows follow. */
export interface CheckboxTreeConfiguration<ID extends StableID = StableID>
  extends CoreCheckboxTreeConfiguration<ID>, PageConfiguration {}

export interface CheckboxTreeControllerOptions<ID extends StableID = StableID>
  extends CoreCheckboxTreeControllerOptions<ID>, PageConfiguration {}

export interface CheckboxTreeController<ID extends StableID = StableID>
  extends PageTreeController<ID, CoreCheckboxTreeController<ID, KeyboardInput, TreeViewEffect<ID>>, CoreCheckboxTreeConfiguration<ID>> {}

export interface CheckboxTreeConnection<ID extends StableID = StableID>
  extends TreeConnection<ID, CoreCheckboxTreeConfiguration<ID>> {
  getChecked(id: ID): CheckboxValue | null
  isDisabled(id: ID): boolean | null
}

export interface CheckboxTreeConnectionOptions<ID extends StableID = StableID>
  extends TreeConnectionOptions<ID, CheckboxTreeController<ID>> {}

export type CheckboxTreeOptions<ID extends StableID = StableID> =
  & Omit<CheckboxTreeControllerOptions<ID>, 'tree'>
  & Omit<CheckboxTreeConnectionOptions<ID>, 'controller'>
  & { readonly nodes: readonly TreeNodeInput<ID>[] }

type CheckboxTreeInput<ID extends StableID> =
  Omit<CheckboxTreeOptions<NoInfer<ID>>, 'nodes'> & { readonly nodes: readonly TreeNodeInput<ID>[] }

export interface CheckboxTreeItemAttributesOptions extends TreeRowFacts {
  readonly checked: CheckboxValue
  readonly current: boolean
  /** Whether the checkbox cannot be changed. A person still goes to its row, unless the whole tree is disabled. */
  readonly disabled: boolean
  /** Whether the whole tree is disabled. */
  readonly rootDisabled?: boolean
}

/** Accessibility attributes a checkbox tree projects on one item, for server rendering and hydration. */
export function getCheckboxTreeItemAttributes(options: CheckboxTreeItemAttributesOptions): HostAttributes {
  return Object.freeze({
    role: 'treeitem', 'aria-level': String(options.level), 'aria-checked': String(options.checked),
    'aria-expanded': options.leaf ? undefined : String(options.expanded),
    'aria-disabled': options.disabled || options.rootDisabled === true ? 'true' : undefined,
    tabindex: options.current && options.rootDisabled !== true ? 0 : -1,
  })
}

export function createCheckboxTreeController<ID extends StableID>(
  options: CheckboxTreeControllerOptions<ID>,
): Result<CheckboxTreeController<ID>> {
  return createPageTree<ID, CoreCheckboxTreeConfiguration<ID>, CoreCheckboxTreeController<ID, KeyboardInput, TreeViewEffect<ID>>>(
    (host) => createCoreCheckboxTreeController(options, host), options,
  )
}

/** Connects a tree with checkboxes to its elements. */
export function connectCheckboxTree<ID extends StableID>(
  options: CheckboxTreeConnectionOptions<ID>,
): CheckboxTreeConnection<ID> {
  return new DOMCheckboxTree(options)
}

export function createCheckboxTree<ID extends StableID>(
  options: CheckboxTreeInput<ID>,
): FacadeConnection<CheckboxTreeConnection<ID>> {
  return unwrap(tryCreateCheckboxTree(options))
}

export function tryCreateCheckboxTree<ID extends StableID>(
  options: CheckboxTreeInput<ID>,
): Result<FacadeConnection<CheckboxTreeConnection<ID>>> {
  return createFacadeConnection(options, (connected: CheckboxTreeOptions<ID>): Result<CheckboxTreeConnection<ID>> => {
    const tree = tryCreateTree(connected.nodes)
    if (!tree.ok) return tree
    const controller = createCheckboxTreeController({ ...connected, tree: tree.value })
    return controller.ok ? { ok: true, value: connectCheckboxTree({ ...connected, controller: controller.value }) } : controller
  })
}

class DOMCheckboxTree<ID extends StableID> extends DOMTree<ID, CoreCheckboxTreeConfiguration<ID>>
  implements CheckboxTreeConnection<ID> {
  #controller: CheckboxTreeController<ID> | undefined

  public constructor(options: CheckboxTreeConnectionOptions<ID>) {
    const { controller } = options
    super(options, {
      root: () => getTreeViewRootAttributes({
        selectionMode: 'multiple', ...controller.getInteraction(), currentAvailable: false,
      }),
      item: (id, facts) => getCheckboxTreeItemAttributes({
        ...facts, checked: controller.getChecked(id) ?? false, current: false,
        disabled: controller.isDisabled(id) !== false, rootDisabled: controller.getInteraction().disabled,
      }),
    })
    this.#controller = controller
  }

  /** Null once the tree is disconnected, because its checkboxes are gone. */
  public getChecked(id: ID): CheckboxValue | null { return this.#controller?.getChecked(id) ?? null }
  public isDisabled(id: ID): boolean | null { return this.#controller?.isDisabled(id) ?? null }
  public override disconnect(): void {
    super.disconnect()
    this.#controller = undefined
  }
}
