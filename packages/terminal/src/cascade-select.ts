import {
  controlledShapeError, createFacadeConnection, createSemanticController, type FacadeConnection,
} from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import type { Tree, TreeNodeInput } from '@sectile/core/tree'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  applyCascadeSelectEvent, cascadeSelectIntent, getCascadeSelectColumns, getCascadeSelectValuePath,
  reconcileCascadeSelectState, synchronizeCascadeSelectState, tryCreateCascadeSelectState,
  type CascadeSelectCommand, type CascadeSelectEvent, type CascadeSelectPolicies, type CascadeSelectState,
} from '@sectile/core/cascade-select'
import { toTerminalCascadeChoiceEvent, tryCreateTerminalCascadeChoiceDomain } from './choice/cascade.js'
import { createPublication } from './choice/publication.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export interface CascadeSelectOptions<ID extends StableID = StableID> {
  readonly nodes: readonly TreeNodeInput<ID>[]
  readonly disabledItems?: readonly ID[]
  readonly policies?: CascadeSelectPolicies<ID>
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly value?: ID | null
  readonly defaultValue?: ID | null
  readonly highlightedValue?: ID | null
  readonly defaultHighlightedValue?: ID | null
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly onValueChange?: (value: ID | null) => void
  readonly onHighlightedValueChange?: (value: ID | null) => void
  readonly onOpenChange?: (open: boolean) => void
  readonly onUpdate?: () => void
}

export type CascadeSelectValueChangeHandler<ID extends StableID = StableID> = NonNullable<CascadeSelectOptions<ID>['onValueChange']>
export type CascadeSelectHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<CascadeSelectOptions<ID>['onHighlightedValueChange']>
export type CascadeSelectOpenChangeHandler<ID extends StableID = StableID> = NonNullable<CascadeSelectOptions<ID>['onOpenChange']>
export type CascadeSelectUpdateHandler<ID extends StableID = StableID> = NonNullable<CascadeSelectOptions<ID>['onUpdate']>

/** What the owner holds now. Each value is given exactly when the select was created with it. */
export interface CascadeSelectControlledValues<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly highlightedValue?: ID | null
  readonly open?: boolean
}

export interface CascadeSelectConnection<ID extends StableID = StableID> {
  readonly tree: Tree<ID>
  getSnapshot(): RevisionSnapshot<CascadeSelectState<ID>>
  getColumns(): readonly (readonly ID[])[]
  getValuePath(): readonly ID[]
  syncControlledValues(values: CascadeSelectControlledValues<ID>): Result<RevisionSnapshot<CascadeSelectState<ID>>>
  handleEvent(event: CascadeSelectEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export function createCascadeSelect<ID extends StableID>(options: CascadeSelectOptions<ID>): FacadeConnection<CascadeSelectConnection<ID>> {
  return unwrap(tryCreateCascadeSelect(options))
}

export function tryCreateCascadeSelect<ID extends StableID>(options: CascadeSelectOptions<ID>): Result<FacadeConnection<CascadeSelectConnection<ID>>> {
  return createFacadeConnection(options, (options) => tryCreateCascadeSelectConnection(options))
}

function tryCreateCascadeSelectConnection<ID extends StableID>(options: CascadeSelectOptions<ID>): Result<CascadeSelectConnection<ID>> {
  const domain = tryCreateTerminalCascadeChoiceDomain(options)
  if (!domain.ok) return domain
  const { tree, eligible } = domain.value
  const policies: CascadeSelectPolicies<ID> = { ...options.policies, eligible }
  const controlled = { value: options.value !== undefined, highlightedValue: options.highlightedValue !== undefined, open: options.open !== undefined }
  const held = { value: controlled.value, highlighted: controlled.highlightedValue, open: controlled.open }
  const runtime = createSemanticController<CascadeSelectState<ID>, CascadeSelectEvent<ID>, CascadeSelectCommand<ID>, CascadeSelectCommand<ID>>({
    interaction: options,
    interactionIntent: (event, state) => cascadeSelectIntent(tree, event, { ...policies, open: state.open, highlighted: state.highlighted }),
    initial: tryCreateCascadeSelectState(tree, {
      value: options.value === undefined ? options.defaultValue ?? null : options.value,
      ...(options.highlightedValue !== undefined ? { highlighted: options.highlightedValue }
        : options.defaultHighlightedValue !== undefined ? { highlighted: options.defaultHighlightedValue } : {}),
      open: options.open ?? options.defaultOpen ?? false,
    }, policies),
    reducer: (state, event) => applyCascadeSelectEvent(tree, state, event, policies),
    reconcile: (previous, proposed) => ({ ok: true, value: reconcileCascadeSelectState(tree, previous, proposed, held) }),
    notify: [
      (previous, proposed) => { if (previous.value !== proposed.value) options.onValueChange?.(proposed.value) },
      (previous, proposed) => { if (previous.highlighted !== proposed.highlighted) options.onHighlightedValueChange?.(proposed.highlighted) },
      (previous, proposed) => { if (previous.open !== proposed.open) options.onOpenChange?.(proposed.open) },
    ],
    toEffect: (command) => command,
    complete: () => { publish() },
  })
  if (!runtime.ok) return runtime
  const controller = runtime.value
  const readState = (): CascadeSelectState<ID> => controller.getSnapshot().state
  const publish = createPublication(() => controller.getSnapshot().revision, options.onUpdate)
  return { ok: true, value: Object.freeze({
    tree,
    getSnapshot: () => controller.getSnapshot(),
    getColumns: () => getCascadeSelectColumns(tree, readState()),
    getValuePath: () => getCascadeSelectValuePath(tree, readState().value),
    syncControlledValues: (values: CascadeSelectControlledValues<ID>) => {
      const error = controlledShapeError('cascade select', controlled, values)
      if (error !== null) return { ok: false, error } as const
      const result = controller.replace(synchronizeCascadeSelectState(tree, readState(), {
        ...(values.value === undefined ? {} : { value: values.value }),
        ...(values.highlightedValue === undefined ? {} : { highlighted: values.highlightedValue }),
        ...(values.open === undefined ? {} : { open: values.open }),
      }, policies))
      if (result.ok) publish()
      return result
    },
    handleEvent: (event: CascadeSelectEvent<ID>) => controller.handle(event).ok,
    handleKeyboardInput: (input: TerminalKeyboardInput) => {
      const event = toCascadeSelectEvent(input, readState().open)
      return event !== null && controller.handle(event).ok
    },
  }) }
}

/** An Escape with no open popup is left to what is around the select. */
function toCascadeSelectEvent(input: TerminalKeyboardInput, open: boolean): Extract<CascadeSelectEvent, string> | null {
  if (input.key === 'escape') return open ? 'close' : null
  const event = toTerminalCascadeChoiceEvent(input)
  return event === 'select' ? 'activate' : event
}
