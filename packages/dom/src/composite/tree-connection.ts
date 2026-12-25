/** The page side of a tree. One with checkboxes differs from one without only in what its rows show. */
import type { Result, StableID } from '@sectile/core'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import type { Tree } from '@sectile/core/tree'
import type {
  TreeController,
  TreeViewCommand,
  TreeViewControlledValues,
  TreeViewEvent,
  TreeViewHost,
  TreeViewState,
} from '@sectile/core/tree-view'
import { setDisclosureAccessibility } from '../interaction/interaction.attributes.js'
import { printableKey, unsupportedKey, type KeyboardInput, type ReadingDirection } from '../interaction/keyboard.js'
import { DOMCompositeHost, type HostAttributes } from './composite-host.js'
import {
  directionOf,
  readArrow,
  withDirection,
  type PageConfiguration,
  type PageController,
  type PageDirection,
} from './reading-direction.js'

export interface TreeViewEffect<ID extends StableID = StableID> {
  readonly type: 'focus-element'
  readonly id: ID
}

export interface TreeViewTransitionDetails<ID extends StableID = StableID> {
  readonly event: TreeViewEvent<ID>
  readonly result: RevisionResult<TreeViewState<ID>, TreeViewEffect<ID>>
}

/** Core's controller of a tree, which takes its reading direction as well. */
export type PageTreeController<ID extends StableID, Controller extends object, Configuration> =
  & Omit<Controller, 'configure'>
  & PageController<Configuration, TreeViewControlledValues<ID>, RevisionSnapshot<TreeViewState<ID>>>

type HostedTree<ID extends StableID, Configuration> =
  PageTreeController<ID, TreeController<ID, Configuration, KeyboardInput, TreeViewEffect<ID>>, Configuration>

export interface TreeConnectionOptions<ID extends StableID, Controller> {
  readonly controller: Controller
  readonly root: HTMLElement
  /** Tells of each event that a person or the application sent, also of one that was refused. */
  readonly onTransition?: (details: TreeViewTransitionDetails<ID>) => void
  readonly onUpdate?: () => void
}

export interface TreeViewItemAttributes<ID extends StableID = StableID> {
  readonly id: ID
}

export interface TreeConnection<ID extends StableID, Configuration> {
  readonly tree: Tree<ID>
  getSnapshot(): RevisionSnapshot<TreeViewState<ID>>
  syncControlledValues(values: TreeViewControlledValues<ID>): Result<RevisionSnapshot<TreeViewState<ID>>>
  /** Puts other rows and rules in the place of the old ones, together with the values that belong to them. */
  configure(
    configuration: Configuration & PageConfiguration,
    values?: TreeViewControlledValues<ID>,
  ): Result<RevisionSnapshot<TreeViewState<ID>>>
  /** Names the tree, unless its author did. */
  setTreeAttributes(label?: string): void
  /** Gives a row its element. The tree writes the element again whenever the row changes. */
  setItemAttributes(element: HTMLElement, attributes: TreeViewItemAttributes<ID>): void
  /** Lets go of a row whose element leaves the page. */
  releaseItem(element: HTMLElement, id: ID): void
  setDisclosureAttributes(element: HTMLElement, id: ID): void
  releaseDisclosure(element: HTMLElement, id: ID): void
  handleEvent(event: TreeViewEvent<ID>): boolean
  /** Whether the tree used the key, so the browser must not act on it as well. */
  handleKeyboardEvent(event: KeyboardEvent): boolean
  focusCurrent(options?: FocusOptions): void
  disconnect(): void
}

/** What every row says of its place in the tree. */
export interface TreeRowFacts {
  /** One-based. */
  readonly level: number
  readonly leaf: boolean
  readonly expanded: boolean
}

export interface TreePresentation<ID extends StableID> {
  readonly root: () => HostAttributes
  readonly item: (id: ID, facts: TreeRowFacts, state: TreeViewState<ID>) => HostAttributes
}

export function toTreeViewEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
  direction: ReadingDirection = 'ltr',
): Extract<TreeViewEvent<ID>, string> | null {
  if (input.altKey === true || input.ctrlKey === true || input.metaKey === true) return null
  if (input.key === 'ArrowDown') return 'next'
  if (input.key === 'ArrowUp') return 'previous'
  if (input.key === 'Home') return 'first'
  if (input.key === 'End') return 'last'
  if (input.key === ' ') return 'toggle-select'
  return readArrow(input.key, direction)
}

export function toTreeViewEffect<ID extends StableID>(command: TreeViewCommand<ID>): TreeViewEffect<ID> {
  return Object.freeze({ type: 'focus-element', id: command.id })
}

/** Lets a tree of Core read the keys of a page. */
export function createPageTree<ID extends StableID, Configuration, Controller extends object>(
  create: (host: TreeViewHost<ID, KeyboardInput, TreeViewEffect<ID>>) => Result<Controller & {
    configure(configuration: Configuration, values?: TreeViewControlledValues<ID>): Result<RevisionSnapshot<TreeViewState<ID>>>
  }>,
  options: PageConfiguration,
): Result<PageTreeController<ID, Controller, Configuration>> {
  const direction: PageDirection = { current: options.direction }
  const created = create({
    toEvent: (input) => toTreeViewEvent<ID>(input, direction.current),
    toEffect: toTreeViewEffect,
    toText: printableKey,
    unsupported: unsupportedKey,
  })
  return created.ok
    ? { ok: true, value: withDirection<Configuration, TreeViewControlledValues<ID>, RevisionSnapshot<TreeViewState<ID>>, Controller>(created.value, direction) }
    : created
}

export class DOMTree<ID extends StableID, Configuration> implements TreeConnection<ID, Configuration> {
  readonly #controller: HostedTree<ID, Configuration>
  readonly #host: DOMCompositeHost<
    ID, TreeViewState<ID>, TreeViewEvent<ID>, TreeViewEffect<ID>,
    Configuration & PageConfiguration, TreeViewControlledValues<ID>, ID, 'disclosure'
  >

  public constructor(
    { controller, root, onTransition, onUpdate }: TreeConnectionOptions<ID, HostedTree<ID, Configuration>>,
    presentation: TreePresentation<ID>,
  ) {
    this.#controller = controller
    this.#host = new DOMCompositeHost({
      root,
      controller,
      rootAttributes: () => ({ ...presentation.root(), dir: directionOf(controller).direction }),
      itemAttributes: (id, state) => {
        const { tree } = controller, depth = tree.depthOf(id)
        return depth === null ? null : presentation.item(id, {
          level: depth + 1, leaf: tree.isLeaf(id) !== false, expanded: state.expansion.has(id),
        }, state)
      },
      // The rows that a change of the branches or of the checked values reaches are most of the ones on the page.
      changed: (previous, state) => previous.selection === state.selection && previous.expansion === state.expansion ? [] : null,
      parts: { disclosure: {
        project: (element, id) => {
          if (!controller.tree.has(id)) return false
          setDisclosureAccessibility(element, controller.getSnapshot().state.expansion.has(id), !controller.available(id))
          return true
        },
        press: (id) => ({ type: 'set-expanded', id, open: !controller.getSnapshot().state.expansion.has(id) }),
      } },
      toEvent: (input) => toTreeViewEvent<ID>(input, controller.direction),
      press: (id) => ({ type: 'toggle-select', id }),
      enter: (id) => ({ type: 'focus', id }),
      start: 'next',
      onTransition,
      onUpdate,
    })
  }

  public get tree(): Tree<ID> { return this.#controller.tree }
  public getSnapshot(): RevisionSnapshot<TreeViewState<ID>> { return this.#host.getSnapshot() }
  public syncControlledValues(values: TreeViewControlledValues<ID>): Result<RevisionSnapshot<TreeViewState<ID>>> {
    return this.#host.syncControlledValues(values)
  }
  public configure(
    configuration: Configuration & PageConfiguration,
    values?: TreeViewControlledValues<ID>,
  ): Result<RevisionSnapshot<TreeViewState<ID>>> {
    return this.#host.configure(configuration, values)
  }
  public setTreeAttributes(label?: string): void { this.#host.setLabel(label) }
  public setItemAttributes(element: HTMLElement, { id }: TreeViewItemAttributes<ID>): void { this.#host.setItem(element, id) }
  public releaseItem(element: HTMLElement, id: ID): void { this.#host.releaseItem(id, element) }
  public setDisclosureAttributes(element: HTMLElement, id: ID): void { this.#host.setPart('disclosure', element, id) }
  public releaseDisclosure(element: HTMLElement, id: ID): void { this.#host.releasePart('disclosure', element, id) }
  public handleEvent(event: TreeViewEvent<ID>): boolean { return this.#host.handleEvent(event) }
  public handleKeyboardEvent(event: KeyboardEvent): boolean { return this.#host.handleKeyboardEvent(event) }
  public focusCurrent(options?: FocusOptions): void { this.#host.focusCurrent(options) }
  public disconnect(): void { this.#host.disconnect() }
}
