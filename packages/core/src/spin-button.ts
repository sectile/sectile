import type { InteractionStateInput } from './interaction.js'
import {
  applySliderEvent,
  isSliderStep,
  isTickEvent,
  moveTick,
  tryRangeSetup,
  type SliderEvent,
  type SliderStep,
} from './internal/composites/slider.composite.js'
import { sameDecimal } from './internal/kernel/bounded-scalar.js'
import { fail, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import {
  createConfiguredController,
  type ConfiguredController,
  type ConfiguredRuntime,
  type ControlHost,
} from './owned-controller.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'
import type { BoundedRangeInput, QuantizedRange } from './structures/range.js'

export interface SpinButtonState {
  readonly value: string
  /** The typed text until it is committed or canceled, or null. */
  readonly draft: string | null
}

export type SpinButtonEvent =
  | SliderEvent
  | { readonly type: 'input'; readonly text: string }
  | 'commit'
  | 'cancel'

export interface SpinButtonPolicies {
  readonly page?: number
  /** Reads a typed text without the space around it. Null refuses it. By default it is a decimal text. */
  readonly parse?: (text: string) => string | null
}

export type SpinButtonParser = NonNullable<SpinButtonPolicies['parse']>

/** A spin button asks its host for nothing. What it shows follows from the state. */
export type SpinButtonUpdate = MachineUpdate<SpinButtonState, never>

export function createSpinButtonState(
  range: QuantizedRange,
  value: string = range.lower,
  draft: string | null = null,
): SpinButtonState {
  return unwrap(tryCreateSpinButtonState(range, value, draft))
}

export function tryCreateSpinButtonState(
  range: QuantizedRange,
  value: string = range.lower,
  draft: string | null = null,
): Result<SpinButtonState> {
  const tick = range.tickOf(value)
  if (tick === null) {
    return fail('construction', 'spin-button-value-outside-lattice', 'Spin button value must lie on the range lattice.', { value })
  }
  if (draft !== null && typeof draft !== 'string') {
    return fail('construction', 'invalid-spin-button-draft', 'Spin button draft must be text or null.')
  }
  return ok(Object.freeze({ value: range.valueAt(tick) as string, draft }))
}

export function applySpinButtonEvent(
  range: QuantizedRange,
  state: SpinButtonState,
  event: SpinButtonEvent,
  policies: SpinButtonPolicies = {},
): Result<SpinButtonUpdate> {
  const { value, draft } = state
  const valid = tryCreateSpinButtonState(range, value, draft)
  if (!valid.ok) return { ok: false, error: { ...valid.error, class: 'transition-rejection' } }
  if (event === 'cancel') return createMachineUpdate(change(state, { draft: null }))
  if (event === 'commit') {
    if (draft === null) return createMachineUpdate(state)
    const typed = readDraft(range, draft, policies.parse)
    return typed.ok ? createMachineUpdate(change(state, { value: typed.value, draft: null })) : typed
  }
  if (isSliderStep(event) || isTickEvent(event)) {
    const moved = applySliderEvent(range, { value: stepStart(range, state, policies.parse) }, event, policies.page)
    return moved.ok ? createMachineUpdate(change(state, { value: moved.value.state.value, draft: null })) : moved
  }
  if (typeof event !== 'object' || event === null || event.type !== 'input') {
    return fail('transition-rejection', 'invalid-spin-button-event', 'Spin button event must step, type, commit or cancel.', { event })
  }
  return typeof event.text === 'string'
    ? createMachineUpdate(change(state, { draft: event.text }))
    : fail('transition-rejection', 'invalid-spin-button-input', 'Spin button input must be text.')
}

/** The value of the range that a typed text stands for, or the reason why it stands for none. */
function readDraft(range: QuantizedRange, draft: string, parse?: SpinButtonParser): Result<string> {
  const text = draft.trim(), parsed = parse === undefined ? text : parse(text)
  const { lower, upper, step } = range, details = { draft, lower, upper, step }
  const tick = parsed === null ? null : range.tickOf(parsed)
  if (tick !== null) return ok(range.valueAt(tick) as string)
  if (text === '') return fail('transition-rejection', 'spin-button-draft-empty', 'Spin button has no typed value.', details)
  const within = parsed === null ? null : range.clamp(parsed)
  if (parsed === null || within === null) {
    return fail('transition-rejection', 'spin-button-draft-invalid', 'Spin button draft must be a number.', details)
  }
  return sameDecimal(within, parsed)
    ? fail('transition-rejection', 'spin-button-draft-off-step', 'Spin button draft must be a whole number of steps from the lower bound.', details)
    : fail('transition-rejection', 'spin-button-draft-outside-range', 'Spin button draft must lie between the bounds.', details)
}

/** Where a step starts: at the typed text when it is a value of the range, and at the committed value otherwise. */
function stepStart(range: QuantizedRange, { value, draft }: SpinButtonState, parse?: SpinButtonParser): string {
  return draftValue(range, draft, parse) ?? value
}

function draftValue(range: QuantizedRange, draft: string | null, parse?: SpinButtonParser): string | null {
  const typed = draft === null ? null : readDraft(range, draft, parse)
  return typed?.ok === true ? typed.value : null
}

function change(state: SpinButtonState, { value = state.value, draft = state.draft }: Partial<SpinButtonState>): SpinButtonState {
  return value === state.value && draft === state.draft ? state : Object.freeze({ value, draft })
}

/** What an owner can change while the control is in use. What it leaves out takes its default. */
export interface SpinButtonConfiguration extends BoundedRangeInput, InteractionStateInput {
  readonly policies?: SpinButtonPolicies
}

/**
 * What the owner holds now. Each value is given exactly when the control was created with it. Where the value is none
 * of the range, the nearest one takes its place, and a spin button that cannot be edited keeps no draft. The owner hears
 * of both.
 */
export interface SpinButtonControlledValues {
  readonly value?: string
  readonly draft?: string | null
}

export interface SpinButtonControllerOptions extends SpinButtonConfiguration, SpinButtonControlledValues {
  /** The value at the start. Defaults to the lower bound. */
  readonly defaultValue?: string
  readonly defaultDraft?: string | null
  readonly onValueChange?: (value: string) => void
  readonly onDraftChange?: (draft: string | null) => void
}

/** A spin button without a screen. */
export interface SpinButtonController<Input> extends ConfiguredController<
  SpinButtonConfiguration, SpinButtonState, SpinButtonEvent, Input, never, SpinButtonControlledValues
> {
  /** The range that is in place now. */
  readonly range: QuantizedRange
  /** Whether a step leads to another value than the one it starts from. */
  canStep(step: SliderStep): boolean
  /** The value that a commit makes of the typed text. Null where it would be refused, and without a text. */
  getDraftValue(): string | null
}

interface SpinButtonSetup {
  readonly range: QuantizedRange
  readonly policies: SpinButtonPolicies
  readonly editable: boolean
}

export function createSpinButtonController<Input>(
  options: SpinButtonControllerOptions,
  host: ControlHost<Input, SpinButtonEvent, never, never, SpinButtonState>,
): Result<SpinButtonController<Input>> {
  const { value, defaultValue, draft, defaultDraft = null } = options
  const controlled = { value: value !== undefined, draft: draft !== undefined }
  const created: Result<ConfiguredRuntime<
    SpinButtonConfiguration, SpinButtonSetup, SpinButtonState, SpinButtonEvent, Input, never, SpinButtonControlledValues
  >> = createConfiguredController<
    SpinButtonConfiguration, SpinButtonSetup, SpinButtonState, SpinButtonEvent, never, Input, never, SpinButtonControlledValues
  >({
    name: 'spin-button',
    prepare: ({ policies = {}, disabled, readOnly, ...bounds }) => {
      const { page } = policies, ranged = tryRangeSetup(page === undefined ? bounds : { ...bounds, page })
      return ranged.ok ? ok({ range: ranged.value.range, policies, editable: disabled !== true && readOnly !== true }) : ranged
    },
    create: (setup) => synchronize(setup, createSpinButtonState(setup.range), {
      value: value ?? defaultValue, draft: draft === undefined ? defaultDraft : draft,
    }),
    values: {
      value: {
        controlled: controlled.value,
        read: (state) => state.value,
        same: sameDecimal,
        notify: (next) => { options.onValueChange?.(next) },
        yields: true,
      },
      draft: {
        controlled: controlled.draft,
        read: (state) => state.draft,
        notify: (next) => { options.onDraftChange?.(next) },
        yields: true,
      },
    },
    // A person can always give up a text.
    intent: (event) => event === 'cancel' ? 'configure' : 'mutate',
    // The key that gives up a text belongs to whatever is around the control while there is none.
    refine: (event, state) => event === 'cancel' && state.draft === null ? null : event,
    apply: ({ range, policies }, state, event) => applySpinButtonEvent(range, state, event, policies),
    reconcile: (_setup, previous, proposed) => ok(change(previous, {
      ...(controlled.value ? {} : { value: proposed.value }), ...(controlled.draft ? {} : { draft: proposed.draft }),
    })),
    synchronize: (setup, state, values) => {
      const taken = synchronize(setup, state, values)
      return taken.ok ? createMachineUpdate(taken.value) : taken
    },
  }, options, host)
  if (!created.ok) return created
  const { controller, setup } = created.value
  return ok(Object.freeze({
    ...controller,
    get range() { return setup().range },
    canStep: (step: SliderStep) => {
      const { range, policies: { page, parse } } = setup()
      const start = range.tickOf(stepStart(range, controller.getSnapshot().state, parse)) as number
      return moveTick(range, start, step, page) !== start
    },
    getDraftValue: () => {
      const { range, policies: { parse } } = setup()
      return draftValue(range, controller.getSnapshot().state.draft, parse)
    },
  }))
}

function synchronize(
  { range, editable }: SpinButtonSetup,
  state: SpinButtonState,
  { value = state.value, draft = state.draft }: { readonly value?: string | undefined; readonly draft?: string | null | undefined },
): Result<SpinButtonState> {
  if (draft !== null && typeof draft !== 'string') {
    return fail('construction', 'invalid-spin-button-draft', 'Spin button draft must be text or null.')
  }
  const near = range.snap(value, 'upper')
  return near === null
    ? fail('construction', 'invalid-decimal', 'Spin button value must be a decimal text.', { value })
    : ok(change(state, { value: near, draft: editable ? draft : null }))
}
