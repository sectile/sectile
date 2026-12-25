import {
  controlledShapeError, createFacadeConnection, createSemanticController, type FacadeConnection,
} from '@sectile/core/adapter-runtime'
import type { Result, StableID } from '@sectile/core'
import {
  applyCascadeListEvent, cascadeListIntent, getCascadeListColumns, getCascadeListValuePath,
  reconcileCascadeListState, synchronizeCascadeListState, tryCreateCascadeListState,
  type CascadeListCommand, type CascadeListEvent, type CascadeListPolicies, type CascadeListState,
} from '@sectile/core/cascade-list'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { Tree, TreeNodeInput } from '@sectile/core/tree'
import { toTerminalCascadeChoiceEvent, tryCreateTerminalCascadeChoiceDomain } from './choice/cascade.js'
import { createPublication } from './choice/publication.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export interface CascadeListOptions<ID extends StableID = StableID> {
  readonly nodes: readonly TreeNodeInput<ID>[]
  readonly disabledItems?: readonly ID[]
  readonly policies?: CascadeListPolicies<ID>
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly value?: ID | null
  readonly defaultValue?: ID | null
  readonly highlightedValue?: ID | null
  readonly defaultHighlightedValue?: ID | null
  readonly onValueChange?: (value: ID | null) => void
  readonly onHighlightedValueChange?: (value: ID | null) => void
  readonly onUpdate?: () => void
}

export type CascadeListValueChangeHandler<ID extends StableID = StableID> = NonNullable<CascadeListOptions<ID>['onValueChange']>
export type CascadeListHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<CascadeListOptions<ID>['onHighlightedValueChange']>
export type CascadeListUpdateHandler<ID extends StableID = StableID> = NonNullable<CascadeListOptions<ID>['onUpdate']>

export interface CascadeListControlledValues<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly highlightedValue?: ID | null
  /** Whether the list holds the focus. The highlight then stays where the person put it. */
  readonly focused?: boolean
}

export interface CascadeListConnection<ID extends StableID = StableID> {
  readonly tree: Tree<ID>
  getSnapshot(): RevisionSnapshot<CascadeListState<ID>>
  getColumns(): readonly (readonly ID[])[]
  getValuePath(): readonly ID[]
  syncControlledValues(values: CascadeListControlledValues<ID>): Result<RevisionSnapshot<CascadeListState<ID>>>
  handleEvent(event: CascadeListEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export function createCascadeList<ID extends StableID>(
  options: CascadeListOptions<ID>,
): FacadeConnection<CascadeListConnection<ID>> {
  return unwrap(tryCreateCascadeList(options))
}

export function tryCreateCascadeList<ID extends StableID>(
  options: CascadeListOptions<ID>,
): Result<FacadeConnection<CascadeListConnection<ID>>> {
  return createFacadeConnection(options, (input) => tryCreateCascadeListConnection(input))
}

function tryCreateCascadeListConnection<ID extends StableID>(
  options: CascadeListOptions<ID>,
): Result<CascadeListConnection<ID>> {
  const domain = tryCreateTerminalCascadeChoiceDomain(options)
  if (!domain.ok) return domain
  const { tree, eligible } = domain.value
  const policies: CascadeListPolicies<ID> = { ...options.policies, eligible }
  const controlled = { value: options.value !== undefined, highlightedValue: options.highlightedValue !== undefined }
  const held = { value: controlled.value, highlighted: controlled.highlightedValue }
  const runtime = createSemanticController<CascadeListState<ID>, CascadeListEvent<ID>, CascadeListCommand<ID>, CascadeListCommand<ID>>({
    interaction: options,
    interactionIntent: (event, state) => cascadeListIntent(tree, event, { ...policies, highlighted: state.highlighted }),
    initial: tryCreateCascadeListState(tree, {
      value: options.value === undefined ? options.defaultValue ?? null : options.value,
      ...(options.highlightedValue !== undefined ? { highlighted: options.highlightedValue }
        : options.defaultHighlightedValue !== undefined ? { highlighted: options.defaultHighlightedValue } : {}),
    }),
    reducer: (state, event) => applyCascadeListEvent(tree, state, event, policies),
    reconcile: (previous, proposed) => ({ ok: true, value: reconcileCascadeListState(tree, previous, proposed, held) }),
    notify: [
      (previous, proposed) => { if (previous.value !== proposed.value) options.onValueChange?.(proposed.value) },
      (previous, proposed) => { if (previous.highlighted !== proposed.highlighted) options.onHighlightedValueChange?.(proposed.highlighted) },
    ],
    toEffect: (command) => command,
    complete: () => { publish() },
  })
  if (!runtime.ok) return runtime
  const controller = runtime.value
  const readState = (): CascadeListState<ID> => controller.getSnapshot().state
  const publish = createPublication(() => controller.getSnapshot().revision, options.onUpdate)
  return { ok: true, value: Object.freeze({
    tree,
    getSnapshot: () => controller.getSnapshot(),
    getColumns: () => getCascadeListColumns(tree, readState()),
    getValuePath: () => getCascadeListValuePath(tree, readState().value),
    syncControlledValues: (values: CascadeListControlledValues<ID>) => {
      const error = controlledShapeError('cascade list', controlled, values)
      if (error !== null) return { ok: false, error } as const
      const result = controller.replace(synchronizeCascadeListState(tree, readState(), {
        ...(values.value === undefined ? {} : { value: values.value }),
        ...(values.highlightedValue === undefined ? {} : { highlighted: values.highlightedValue }),
        ...(values.focused === undefined ? {} : { focused: values.focused }),
      }))
      if (result.ok) publish()
      return result
    },
    handleEvent: (event: CascadeListEvent<ID>) => controller.handle(event).ok,
    handleKeyboardInput: (input: TerminalKeyboardInput) => {
      const event = toTerminalCascadeChoiceEvent<ID>(input)
      return event !== null && controller.handle(event).ok
    },
  }) }
}
