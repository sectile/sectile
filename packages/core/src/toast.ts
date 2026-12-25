import type { InteractionStateInput } from './interaction.js'
import { bindCanonicalState, fail, hasCanonicalState, ok, validateStableID } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import {
  applyPauseEvent,
  createPauseState,
  isPaused,
  isPauseEvent,
  type PauseEvent,
  type PauseReason,
  type PauseState,
} from './internal/state/pause.state.js'
import { createConfiguredController, type ConfiguredController, type ControlHost } from './owned-controller.js'
import { unwrap } from './result.js'
import type { Result, SectileError, StableID } from './shared.js'

/** User-defined notification category projected to `data-kind`. */
export type ToastKind = string

/** Why toasts wait for now. Their time goes on by itself once every reason is gone. */
export type ToastPauseReason = PauseReason

export interface ToastInput<ID extends StableID = StableID> {
  readonly id: ID
  readonly title: string
  /** `null` is a toast without a description, also in an update. */
  readonly description?: string | null
  readonly kind?: ToastKind
  /** How long the toast stays, in milliseconds. `null` keeps it until it is dismissed. */
  readonly durationMs?: number | null
}

export interface ToastItem<ID extends StableID = StableID> {
  readonly id: ID
  readonly title: string
  readonly description: string | null
  readonly kind: ToastKind
  readonly durationMs: number | null
  readonly remainingMs: number | null
}

export interface ToastState<ID extends StableID = StableID> extends PauseState {
  readonly items: readonly ToastItem<ID>[]
}

export interface ToastStateInput<ID extends StableID = StableID> extends Partial<PauseState> {
  readonly items?: readonly ToastInput<ID>[]
}

export type ToastEvent<ID extends StableID = StableID> =
  | { readonly type: 'push'; readonly toast: ToastInput<ID> }
  /**
   * What the update leaves out stays. A toast with another text, kind or duration has its whole time again, and so has
   * one whose update names a duration.
   */
  | { readonly type: 'update'; readonly id: ID; readonly toast: Partial<Omit<ToastInput<ID>, 'id'>> }
  | { readonly type: 'dismiss'; readonly id: ID }
  | 'dismiss-all'
  | { readonly type: 'tick'; readonly elapsedMs: number }
  | PauseEvent

export type ToastDismissReason = 'manual' | 'timeout' | 'overflow'

export type ToastCommand<ID extends StableID = StableID> =
  /** A new toast, or one with another text, is there to be told. */
  | { readonly type: 'announce-toast'; readonly toast: ToastItem<ID> }
  | { readonly type: 'toast-dismissed'; readonly id: ID; readonly reason: ToastDismissReason }

/** Which toast leaves when every visible one stays until dismissed: the first one shown, or the new one. */
export type ToastPersistentOverflow = 'oldest' | 'newest'

export interface ToastPolicies {
  /** How long a toast stays that names no duration. Defaults to 5000. */
  readonly defaultDurationMs?: number | null
  /** The most toasts shown at a time. A new one beyond it removes the oldest visible toast that has a duration. */
  readonly maxVisible?: number
  /** Which toast leaves when no visible one has a duration. Default `oldest`; with `newest` the new toast is not shown. */
  readonly persistentOverflow?: ToastPersistentOverflow
}

export type ToastUpdate<ID extends StableID = StableID> = MachineUpdate<ToastState<ID>, ToastCommand<ID>>

type ToastRules = Required<ToastPolicies>

/** The toasts as an application gives them, without the time that each of them has left. O(n). */
export function getToastInputs<ID extends StableID>(items: readonly ToastItem<ID>[]): readonly ToastInput<ID>[] {
  return Object.freeze(items.map(({ id, title, description, kind, durationMs }) => Object.freeze({
    id, title, ...(description === null ? {} : { description }), kind, durationMs,
  })))
}

export function createToastState<ID extends StableID>(
  input: ToastStateInput<ID> = {},
  policies: ToastPolicies = {},
): ToastState<ID> {
  return unwrap(tryCreateToastState(input, policies))
}

export function tryCreateToastState<ID extends StableID>(
  { items = [], paused = false, pauseReasons = [] }: ToastStateInput<ID> = {},
  policies: ToastPolicies = {},
): Result<ToastState<ID>> {
  const rules = resolvePolicies(policies)
  if (!rules.ok) return rules
  const normalized = normalizeToasts(items, rules.value.defaultDurationMs)
  if (!normalized.ok) return normalized
  const pause = createPauseState(paused, pauseReasons)
  if (pause === null) {
    return fail('construction', 'invalid-toast-pause', 'Toasts are paused or not, and wait only for the focus, a pointer or their visibility.')
  }
  const { shown } = limitToasts(normalized.value, rules.value)
  return ok(bindCanonicalState(tryCreateToastState, Object.freeze({ items: Object.freeze(shown), ...pause })))
}

/** Whether the time of the toasts stands still. */
export function isToastCountdownPaused(state: ToastState): boolean {
  return isPaused(state)
}

/** Whether time changes something, so that a host has to count it. O(n). */
export function isToastCountdownRunning(state: ToastState): boolean {
  return !isPaused(state) && state.items.some(({ remainingMs }) => remainingMs !== null && remainingMs > 0)
}

export function applyToastEvent<ID extends StableID>(
  state: ToastState<ID>,
  event: ToastEvent<NoInfer<ID>>,
  policies: ToastPolicies = {},
): Result<ToastUpdate<ID>> {
  const rules = resolvePolicies(policies)
  if (!rules.ok) return refuse(rules.error)
  const invalid = foreignStateError(state)
  if (invalid !== null) return refuse(invalid)
  if (isPauseEvent(event)) return createMachineUpdate(change(state, applyPauseEvent(state, event)))
  if (event === 'dismiss-all') {
    return createMachineUpdate(change(state, { items: [] }), state.items.map(({ id }) => dismissed(id, 'manual')))
  }
  switch (event.type) {
    case 'push': return pushToast(state, event.toast, rules.value)
    case 'update': return updateToast(state, event, rules.value)
    case 'dismiss':
      return state.items.some(({ id }) => id === event.id)
        ? createMachineUpdate(change(state, { items: state.items.filter(({ id }) => id !== event.id) }), [dismissed(event.id, 'manual')])
        : fail('transition-rejection', 'toast-id-missing', 'The toast to dismiss does not exist.')
    case 'tick': return passTime(state, event.elapsedMs)
    default:
      return fail('transition-rejection', 'invalid-toast-event', 'Toast event must be a toast, a dismissal, a time or a pause.', { event })
  }
}

function pushToast<ID extends StableID>(
  state: ToastState<ID>, input: ToastInput<ID>, rules: ToastRules,
): Result<ToastUpdate<ID>> {
  const toast = normalizeToast(input, rules.defaultDurationMs)
  if (!toast.ok) return refuse(toast.error)
  if (state.items.some(({ id }) => id === toast.value.id)) {
    return fail('transition-rejection', 'toast-id-duplicate', 'Toast identifiers must be unique.')
  }
  const { shown, left } = limitToasts([...state.items, toast.value], rules)
  return createMachineUpdate(change(state, { items: shown }), [
    ...left.map(({ id }) => dismissed(id, 'overflow')),
    // A toast that is not shown is not announced either.
    ...(left.includes(toast.value) ? [] : [announced(toast.value)]),
  ])
}

function updateToast<ID extends StableID>(
  state: ToastState<ID>, { id, toast }: Extract<ToastEvent<ID>, { readonly type: 'update' }>, rules: ToastRules,
): Result<ToastUpdate<ID>> {
  const current = state.items.find((item) => item.id === id)
  if (current === undefined) return fail('transition-rejection', 'toast-id-missing', 'The toast to update does not exist.')
  const { title = current.title, description = current.description, kind = current.kind, durationMs = current.durationMs } = toast
  const next = normalizeToast({ id, title, description, kind, durationMs }, rules.defaultDurationMs)
  if (!next.ok) return refuse(next.error)
  if (toast.durationMs === undefined && sameToast(current, next.value)) return createMachineUpdate(state)
  return createMachineUpdate(
    change(state, { items: state.items.map((item) => item === current ? next.value : item) }),
    sameText(current, next.value) ? [] : [announced(next.value)],
  )
}

function passTime<ID extends StableID>(state: ToastState<ID>, elapsedMs: number): Result<ToastUpdate<ID>> {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    return fail('transition-rejection', 'toast-elapsed-invalid', 'Toast elapsed time must be finite and non-negative.')
  }
  if (isPaused(state) || elapsedMs === 0) return createMachineUpdate(state)
  const items: ToastItem<ID>[] = [], commands: ToastCommand<ID>[] = []
  for (const item of state.items) {
    // A toast without time left waits for its owner, who was asked to take it away.
    if (item.remainingMs === null || item.remainingMs === 0) items.push(item)
    else if (item.remainingMs > elapsedMs) items.push(Object.freeze({ ...item, remainingMs: item.remainingMs - elapsedMs }))
    else commands.push(dismissed(item.id, 'timeout'))
  }
  return createMachineUpdate(change(state, { items }), commands)
}

/**
 * Takes a list of toasts from the application, or other policies for the toasts that are there. A toast that stays as it
 * was keeps the time that it has left, and one with another text, kind or duration has its whole time again. Toasts
 * beyond the limit are dismissed as if the list had been pushed one by one.
 */
export function synchronizeToastState<ID extends StableID>(
  state: ToastState<ID>,
  items: readonly ToastInput<NoInfer<ID>>[] = state.items,
  policies: ToastPolicies = {},
): Result<ToastUpdate<ID>> {
  const rules = resolvePolicies(policies)
  if (!rules.ok) return rules
  const invalid = foreignStateError(state)
  if (invalid !== null) return refuse(invalid)
  const normalized: Result<readonly ToastItem<ID>[]> = items === state.items
    ? ok(state.items)
    : normalizeToasts(items, rules.value.defaultDurationMs)
  if (!normalized.ok) return normalized
  const held = new Map(state.items.map((item) => [item.id, item] as const))
  const untold = new Set<ToastItem<ID>>()
  const { shown, left } = limitToasts(normalized.value.map((item) => {
    const current = held.get(item.id)
    if (current !== undefined && sameToast(current, item)) return current
    if (current === undefined || !sameText(current, item)) untold.add(item)
    return item
  }), rules.value)
  return createMachineUpdate(change(state, { items: shown }), [
    ...left.map(({ id }) => dismissed(id, 'overflow')),
    ...shown.filter((item) => untold.has(item)).map(announced),
  ])
}

/**
 * What stays of a proposal while the owner of the list has not answered: the pause and the time of each toast. A toast
 * whose time is up waits without counting further, and a text that is not accepted starts no time again.
 */
function keepOwnedToasts<ID extends StableID>(
  previous: ToastState<ID>, proposed: ToastState<ID>, event: ToastEvent<ID>,
): ToastState<ID> {
  if (proposed.items === previous.items) return proposed
  const next = new Map(proposed.items.map((item) => [item.id, item] as const))
  const timesOut = typeof event === 'object' && event.type === 'tick'
  return change(previous, {
    paused: proposed.paused, pauseReasons: proposed.pauseReasons,
    items: previous.items.map((item) => {
      const candidate = next.get(item.id)
      if (candidate === undefined) return timesOut ? Object.freeze({ ...item, remainingMs: 0 }) : item
      return sameToast(item, candidate) ? candidate : item
    }),
  })
}

/** What the owner holds now. The list is given exactly when the toasts were created with it. */
export interface ToastControlledValues<ID extends StableID = StableID> {
  readonly items?: readonly ToastInput<ID>[]
}

export interface ToastControllerOptions<ID extends StableID = StableID>
  extends ToastPolicies, ToastControlledValues<ID> {
  readonly defaultItems?: readonly ToastInput<ID>[]
  /** Runs for a toast that comes, changes or goes. The time that passes changes no list. */
  readonly onItemsChange?: (items: readonly ToastItem<NoInfer<ID>>[]) => void
  /** Runs for each new toast that is shown and for each other text of one, once a list that the owner holds has it. */
  readonly onAnnounce?: (toast: ToastItem<NoInfer<ID>>) => void
  /** Runs when a person closed a toast, its time ran out or there was no room for it. The owner of a list may still keep it. */
  readonly onDismiss?: (id: NoInfer<ID>, reason: ToastDismissReason) => void
}

/** Toasts without a screen. */
export type ToastController<ID extends StableID, Input, Effect> = ConfiguredController<
  ToastPolicies, ToastState<ID>, ToastEvent<ID>, Input, Effect, ToastControlledValues<ID>
>

export function createToastController<ID extends StableID, Input, Effect>(
  options: ToastControllerOptions<ID>,
  host: ControlHost<Input, ToastEvent<ID>, ToastCommand<ID>, Effect, ToastState<ID>>,
): Result<ToastController<ID, Input, Effect>> {
  const controlled = options.items !== undefined
  const created = createConfiguredController<
    ToastPolicies & Pick<InteractionStateInput, 'disabled'>, ToastRules, ToastState<ID>, ToastEvent<ID>, ToastCommand<ID>,
    Input, Effect, ToastControlledValues<ID>
  >({
    name: 'toast list',
    prepare: resolvePolicies,
    create: (rules) => tryCreateToastState({ items: options.items ?? options.defaultItems ?? [] }, rules),
    values: {
      items: {
        controlled, yields: true,
        read: (state) => state.items,
        same: sameToasts,
        notify: (items) => { options.onItemsChange?.(items as readonly ToastItem<ID>[]) },
      },
    },
    // Toasts leave also from a page that a person cannot use for now.
    intent: () => 'configure',
    apply: (rules, state, event) => {
      const update = applyToastEvent(state, event, rules)
      // An owner may still refuse a toast, so it is announced once the list has it.
      return update.ok && controlled
        ? createMachineUpdate(update.value.state, update.value.commands.filter(({ type }) => type !== 'announce-toast'))
        : update
    },
    reconcile: (_rules, previous, proposed, event) => ok(controlled ? keepOwnedToasts(previous, proposed, event) : proposed),
    synchronize: (rules, state, { items }) => synchronizeToastState(state, items, rules),
    report: (command) => {
      if (command.type === 'announce-toast') options.onAnnounce?.(command.toast)
      else options.onDismiss?.(command.id, command.reason)
    },
  }, options, host)
  return created.ok ? ok(Object.freeze(created.value.controller)) : created
}

function resolvePolicies(
  { defaultDurationMs = 5000, maxVisible = Number.POSITIVE_INFINITY, persistentOverflow = 'oldest' }: ToastPolicies,
): Result<ToastRules> {
  if (!isDuration(defaultDurationMs)) return invalidDuration()
  return maxVisible === Number.POSITIVE_INFINITY || (Number.isInteger(maxVisible) && maxVisible > 0)
    ? ok({ defaultDurationMs, maxVisible, persistentOverflow })
    : fail('construction', 'toast-max-visible-invalid', 'Toast maxVisible must be a positive integer.')
}

/** Parts the toasts that have room from the ones that leave, as if they had been pushed one by one. O(n). */
function limitToasts<ID extends StableID>(
  items: readonly ToastItem<ID>[], { maxVisible, persistentOverflow }: ToastRules,
): { readonly shown: readonly ToastItem<ID>[]; readonly left: readonly ToastItem<ID>[] } {
  const excess = items.length - maxVisible
  if (excess <= 0) return { shown: items, left: [] }
  const leaving = new Set<ToastItem<ID>>()
  // The last item is the new one: it was not visible yet, so its duration does not decide.
  for (const item of items.slice(0, -1)) if (leaving.size < excess && item.durationMs !== null) leaving.add(item)
  for (const item of persistentOverflow === 'newest' ? [...items].reverse() : items) if (leaving.size < excess) leaving.add(item)
  return { shown: items.filter((item) => !leaving.has(item)), left: items.filter((item) => leaving.has(item)) }
}

/** A state with other parts, or the same one when nothing changes. */
function change<ID extends StableID>(
  state: ToastState<ID>,
  { items = state.items, paused = state.paused, pauseReasons = state.pauseReasons }: Partial<ToastState<ID>>,
): ToastState<ID> {
  const kept = items === state.items
    || (items.length === state.items.length && items.every((item, index) => item === state.items[index]))
  if (kept && paused === state.paused && pauseReasons === state.pauseReasons) return state
  const next = Object.freeze({ items: kept ? state.items : Object.freeze(items), paused, pauseReasons })
  // Foreign states may alias mutable items; successful validation alone cannot make them trusted.
  return hasCanonicalState(tryCreateToastState, state) ? bindCanonicalState(tryCreateToastState, next) : next
}

/** What is wrong with a state that this module did not make. O(n) for such a state, and constant for the others. */
function foreignStateError(state: ToastState): SectileError | null {
  if (hasCanonicalState(tryCreateToastState, state)) return null
  const { items, paused, pauseReasons = [] } = state
  const valid = tryCreateToastState({ items, paused, pauseReasons })
  if (!valid.ok) return valid.error
  return items.every(({ durationMs, remainingMs }) => durationMs === null
    ? remainingMs === null
    : typeof remainingMs === 'number' && remainingMs >= 0 && remainingMs <= durationMs)
    ? null
    : { class: 'construction', code: 'toast-remaining-invalid', message: 'A toast has a part of its duration left, or null when it stays.' }
}

function normalizeToasts<ID extends StableID>(
  inputs: readonly ToastInput<ID>[], defaultDurationMs: number | null,
): Result<readonly ToastItem<ID>[]> {
  const items = new Map<ID, ToastItem<ID>>()
  for (const input of inputs) {
    const item = normalizeToast(input, defaultDurationMs)
    if (!item.ok) return item
    if (items.has(item.value.id)) return fail('construction', 'toast-id-duplicate', 'Toast identifiers must be unique.')
    items.set(item.value.id, item.value)
  }
  return ok([...items.values()])
}

function normalizeToast<ID extends StableID>(
  input: ToastInput<ID>, defaultDurationMs: number | null,
): Result<ToastItem<ID>> {
  const { id, title, description, kind = '', durationMs = defaultDurationMs } = input
  const invalid = validateStableID(id)
  if (invalid !== null) return { ok: false, error: invalid }
  if (![title, description ?? '', kind].every((text) => typeof text === 'string')) {
    return fail('construction', 'toast-text-invalid', 'Toast title, description and kind must be text.')
  }
  const name = title.trim()
  if (name === '') return fail('construction', 'toast-title-empty', 'Toast title must not be empty.')
  if (!isDuration(durationMs)) return invalidDuration()
  return ok(Object.freeze({
    id, title: name, description: description?.trim() || null, kind: kind.trim() || 'info', durationMs, remainingMs: durationMs,
  }))
}

function isDuration(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value) && value > 0)
}

function invalidDuration(): Result<never> {
  return fail('construction', 'toast-duration-invalid', 'Toast duration must be positive and finite, or null.')
}

function sameText(left: ToastItem, right: ToastItem): boolean {
  return left.title === right.title && left.description === right.description
}

function sameToast(left: ToastItem, right: ToastItem): boolean {
  return sameText(left, right) && left.kind === right.kind && left.durationMs === right.durationMs
}

/** Whether two lists hold the same toasts, of which the second one may come from the application as it wrote it. */
function sameToasts(left: readonly ToastInput[], right: readonly ToastInput[]): boolean {
  return left === right || (left.length === right.length && left.every((item, index) => {
    const other = right[index] as ToastInput
    return item === other || (item.id === other.id && sameWords(item.title, other.title)
      && sameWords(item.description, other.description) && sameWords(item.kind ?? 'info', other.kind ?? 'info')
      // One that names no duration has the default one.
      && (item.durationMs === other.durationMs || item.durationMs === undefined || other.durationMs === undefined))
  }))
}

function sameWords(left: string | null | undefined, right: string | null | undefined): boolean {
  return left === right || (left?.trim() || null) === (right?.trim() || null)
}

function announced<ID extends StableID>(toast: ToastItem<ID>): ToastCommand<ID> {
  return { type: 'announce-toast', toast }
}

function dismissed<ID extends StableID>(id: ID, reason: ToastDismissReason): ToastCommand<ID> {
  return { type: 'toast-dismissed', id, reason }
}

function refuse(error: SectileError): Result<never> {
  return { ok: false, error: { ...error, class: 'transition-rejection' } }
}
