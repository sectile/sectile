import { computed, getCurrentScope, nextTick, onScopeDispose, shallowRef, type InjectionKey, type Ref } from 'vue'
import { useActionBinding, type ActionBinding, type ActionSource } from '../headless/action-binding'
import { startAsyncWork, type AsyncWork } from '@sectile/vue/data-source'
import { createAsyncRequestOwner } from '../headless/async-request-owner'
import { overlayMessages } from './overlay.messages'

export type OverlayOpenOutcome<Data> =
  | { readonly status: 'accepted'; readonly data: Data }
  | { readonly status: 'failed'; readonly error: unknown }
  | { readonly status: 'canceled' | 'busy' | 'unavailable' }

/** Outcome of `closeAfter`: `accepted` carries the work result once the overlay finished closing. */
export type OverlayCloseOutcome<Result> = OverlayOpenOutcome<Result>

// Work that accepts `undefined` (or takes no input) can be passed without an input.
type CloseAfterInput<WorkInput> = undefined extends WorkInput ? [input?: WorkInput] : [input: WorkInput]

export type OverlayView<Data> =
  | { readonly open: false; readonly ready: false; readonly data: undefined }
  | { readonly open: boolean; readonly ready: true; readonly data: Data; readonly source?: ActionSource | undefined }

export interface OverlayFeedbackState {
  readonly status: 'pending' | 'failed'
  readonly message: string
  readonly retry?: () => void
  readonly cancel?: () => void
}

export interface OverlayFeedback extends OverlayFeedbackState {
  readonly source?: ActionSource | undefined
  readonly binding?: symbol | undefined
  readonly startedAt: number
}

export interface OverlayPort {
  available(): boolean
  presented(): boolean
  /** What the panel is placed next to, whether or not that can be used now. Empty for a panel that needs none. */
  anchors(): readonly unknown[]
  /** Built-in feedback text of the attached root, used when the controller's own `messages` has none; English otherwise. */
  message?(key: 'loading' | 'loadFailed'): string
}

export interface OverlayMessages {
  readonly loading?: string
  readonly error?: string
  readonly retry?: string
  readonly cancel?: string
}

export interface OverlayOptions<Input, Data> {
  /** Prepares the data before the overlay opens. */
  readonly load: AsyncWork<Input, Data>
  readonly triggerInput?: () => Input
  readonly key?: (input: Input) => string | number
  readonly messages?: OverlayMessages
}

/** Options of an overlay that opens without `load`: its data is the input it opens with. */
type OverlayInputOptions<Input> = { readonly load?: undefined; readonly messages?: OverlayMessages } & (
  | { readonly triggerInput: () => Input; readonly key?: (input: Input) => string | number }
  | { readonly triggerInput?: () => Input; readonly key: (input: Input) => string | number }
)

interface OverlayRuntime<Data> {
  readonly view: Readonly<Ref<OverlayView<Data>>>
  readonly feedback: Readonly<Ref<OverlayFeedback | undefined>>
  readonly messages: OverlayMessages
  readonly trigger: ActionBinding
  /** True while `closeAfter` work runs; the attached root refuses user dismissal. */
  readonly settling: Readonly<Ref<boolean>>
  /** True while the attached root can open. */
  readonly available: Readonly<Ref<boolean>>
  attach(port: OverlayPort): (() => void) | undefined
  afterClose(port: OverlayPort): void
  availabilityChanged(port: OverlayPort): void
}

export const overlayRuntime = Symbol('OverlayRuntime')

/** Provided by each panel overlay root: built-in close buttons render disabled while it is true. */
export const overlayCloseBlocked: InjectionKey<Readonly<Ref<boolean>>> = Symbol('OverlayCloseBlocked')

/** What a panel reads about its own root to choose its built-in parts. */
export interface OverlayPanelRoot {
  readonly open: boolean
  /** A popover that is modal or presented as a sheet. */
  readonly modal: boolean
  /** A swipe closes the panel. */
  readonly swipe: boolean
}

/** Provided by each panel overlay root, so a nested panel never reads an outer root. */
export const overlayPanelRoot: InjectionKey<OverlayPanelRoot> = Symbol('OverlayPanelRoot')

export interface OverlayController<Input, Data> {
  readonly open: Readonly<Ref<boolean>>
  readonly pending: Readonly<Ref<boolean>>
  readonly error: Readonly<Ref<unknown>>
  requestOpen(...args: undefined extends Input ? [input?: Input, source?: ActionSource] : [input: Input, source?: ActionSource]): Promise<OverlayOpenOutcome<Data>>
  bind(readInput: () => Input): ActionBinding
  /**
   * Runs `work` while the open overlay refuses user dismissal, then closes it through its exit motion.
   * A failure keeps the overlay open and sets `error`; `close()` or unmounting cancels the work.
   */
  closeAfter<WorkInput, Result>(work: AsyncWork<WorkInput, Result>, ...input: CloseAfterInput<WorkInput>): Promise<OverlayCloseOutcome<Awaited<Result>>>
  close(): Promise<void>
  readonly [overlayRuntime]: OverlayRuntime<Data>
}

interface OpenRequestDetails<Data> {
  readonly key: unknown
  readonly outcome: Promise<OverlayOpenOutcome<Data>>
  readonly finish: (outcome: OverlayOpenOutcome<Data>) => void
  committing: boolean
}

const closed = { open: false, ready: false, data: undefined } as const

/** Opens without input or preparation, for an overlay that only needs `closeAfter`. */
export function useOverlay(options?: { readonly load?: undefined; readonly messages?: OverlayMessages }): OverlayController<undefined, undefined>
/** Opens without preparation; the data is the input from `triggerInput`, `bind` or `requestOpen`. */
export function useOverlay<Input>(options: OverlayInputOptions<Input>): OverlayController<Input, Awaited<Input>>
/** Runs `load` with the input and opens with its result. */
export function useOverlay<Input, Data>(options: OverlayOptions<Input, Data>): OverlayController<Input, Awaited<Data>>
export function useOverlay(options: object = {}): unknown {
  // The overloads pin each option shape to its data type; the shared implementation reads them uniformly.
  return createOverlay(options as Partial<OverlayOptions<unknown, unknown>>)
}

function createOverlay<Input, Data>(options: Partial<OverlayOptions<Input, Data>>): OverlayController<Input, Awaited<Data>> {
  type Payload = Awaited<Data>
  const load = options.load ?? ((input: Input) => input as unknown as Data)
  const view = shallowRef<OverlayView<Payload>>(closed)
  const display = shallowRef<OverlayPort>()
  const feedback = shallowRef<OverlayFeedback>()
  const error = shallowRef<unknown>()
  const closing = shallowRef<{ outcome: Promise<void>; finish: () => void }>()
  const messages = options.messages ?? {}
  const requests = createAsyncRequestOwner<OpenRequestDetails<Payload>>(details => details.finish({ status: 'canceled' }))
  // `working` refuses user dismissal; `closing` keeps `pending` through the exit motion after success.
  const settling = shallowRef<'working' | 'closing'>()
  const settles = createAsyncRequestOwner<() => void>(cancel => cancel())
  const available = shallowRef(false)
  let shownKey: unknown
  let disposed = false

  function finishClose() {
    const close = closing.value
    view.value = closed
    closing.value = undefined
    close?.finish()
  }

  function close(): Promise<void> {
    if (closing.value) {
      // The exit goes on; only what waits for its end is dropped.
      const { outcome } = closing.value
      const waiting = requests.take()
      feedback.value = undefined
      error.value = undefined
      waiting?.cancel()
      return outcome
    }
    const settle = settles.take()
    const request = requests.take()
    const current = view.value
    const port = display.value
    let finish!: () => void
    const outcome = new Promise<void>(resolve => { finish = resolve })
    closing.value = { outcome, finish }
    feedback.value = undefined
    error.value = undefined
    if (current.ready) view.value = { ...current, open: false }
    // Cleared after `closing` is set, so a synchronous `pending` subscriber cannot start new work here.
    if (settle) settling.value = undefined
    settle?.cancel()
    request?.cancel()
    if (!current.ready || !port?.available() || !port.presented()) finishClose()
    return outcome
  }

  function failInput(cause: unknown, source?: ActionSource) {
    if (!requests.current && !view.value.open) {
      // Without an attached root no feedback is shown, so the English default only fills the record.
      const message = messages.error ?? display.value?.message?.('loadFailed') ?? overlayMessages.loadFailed
      const failure: OverlayFeedback = {
        status: 'failed', message, source, startedAt: Date.now(),
      }
      feedback.value = failure
      if (feedback.value === failure) error.value = cause
    }
    const result: OverlayOpenOutcome<Payload> = { status: 'failed', error: cause }
    return Promise.resolve(result)
  }

  function start(input: Input, source?: ActionSource, binding?: symbol): Promise<OverlayOpenOutcome<Payload>> {
    const port = display.value
    // While the panel leaves, its opener can still be inert, so availability is judged once the exit has finished.
    if (disposed || !port || !(closing.value || port.available())) return Promise.resolve({ status: 'unavailable' })
    let key: unknown
    try {
      key = options.key ? options.key(input) : input
    } catch (cause) {
      return failInput(cause, source)
    }
    if (disposed || display.value !== port || !(closing.value || port.available())) return Promise.resolve({ status: 'canceled' })
    const attempt = requests.current?.details
    if (attempt) {
      if (Object.is(attempt.key, key)) return attempt.outcome
      if (attempt.committing) return Promise.resolve({ status: 'busy' })
    } else if (view.value.ready && !closing.value) {
      return Promise.resolve(Object.is(shownKey, key)
        ? { status: 'accepted', data: view.value.data } : { status: 'busy' })
    }
    let finish!: OpenRequestDetails<Payload>['finish']
    const outcome = new Promise<OverlayOpenOutcome<Payload>>(resolve => { finish = resolve })
    const details = { key, outcome, finish, committing: false }
    const { request, previous } = requests.reserve(details)
    error.value = undefined
    if (request.isCurrent()) {
      feedback.value = {
        status: 'pending', message: messages.loading ?? port.message?.('loading') ?? overlayMessages.loading, source, binding, startedAt: Date.now(),
        cancel: () => { if (request.isCurrent()) void close() },
      }
    }
    previous?.cancel()

    void startAsyncWork({ work: load, input, signal: request.signal }).outcome.then(async result => {
      if (!request.isCurrent()) return
      // One closed render separates the exit from the next opening, so the body is mounted again.
      while (closing.value && result.status === 'succeeded') {
        await closing.value.outcome
        await nextTick()
        if (!request.isCurrent()) return
      }
      const openable = display.value === port && (closing.value !== undefined || port.available())
      if (!request.isCurrent()) return
      if (!openable || result.status === 'canceled') {
        void close()
        return
      }
      if (result.status === 'failed') {
        request.release()
        const failure: OverlayFeedback = {
          status: 'failed', message: messages.error ?? port.message?.('loadFailed') ?? overlayMessages.loadFailed, source, binding, startedAt: Date.now(),
          retry: () => { if (feedback.value === failure && port.available()) void start(input, source, binding) },
        }
        feedback.value = failure
        if (feedback.value === failure) error.value = result.error
        finish(result)
        return
      }
      details.committing = true
      shownKey = key
      feedback.value = undefined
      if (request.isCurrent()) view.value = { open: true, ready: true, data: result.result, source }
      await nextTick()
      if (!request.isCurrent()) return
      if (display.value === port && view.value.open && port.available() && request.release()) {
        finish({ status: 'accepted', data: result.result })
      } else if (request.isCurrent()) {
        void close()
      }
    })
    return outcome
  }

  function closeAfter<WorkInput, Result>(work: AsyncWork<WorkInput, Result>, ...args: CloseAfterInput<WorkInput>): Promise<OverlayCloseOutcome<Awaited<Result>>> {
    type Outcome = OverlayCloseOutcome<Awaited<Result>>
    const input = args[0] as WorkInput
    if (disposed || !display.value) return Promise.resolve({ status: 'unavailable' })
    if (closing.value || settling.value || requests.current) return Promise.resolve({ status: 'busy' })
    if (!view.value.open) return Promise.resolve({ status: 'unavailable' })
    let finish!: (outcome: Outcome) => void
    const outcome = new Promise<Outcome>(resolve => { finish = resolve })
    const { request } = settles.reserve(() => finish({ status: 'canceled' }))
    settling.value = 'working'
    error.value = undefined
    void startAsyncWork({ work, input, signal: request.signal }).outcome.then(async result => {
      // A canceled request already resolved its outcome from `close()`.
      if (!request.release()) return
      if (result.status !== 'succeeded') {
        if (result.status === 'failed') error.value = result.error
        settling.value = undefined
        finish(result.status === 'failed' ? result : { status: 'canceled' })
        return
      }
      settling.value = 'closing'
      await close()
      if (settling.value === 'closing') settling.value = undefined
      finish({ status: 'accepted', data: result.result })
    })
    return outcome
  }

  function bind(readInput: () => Input): ActionBinding {
    const id = Symbol()
    return useActionBinding({
      pending: () => feedback.value?.status === 'pending' && feedback.value.binding === id,
      canInvoke: () => !view.value.open && (closing.value ? display.value !== undefined : display.value?.available() === true),
      invoke(source) {
        try {
          return start(readInput(), source, id)
        } catch (cause) {
          return failInput(cause, source)
        }
      },
    })
  }

  // Only `useOverlay()` without `load` or `key` takes no input, so only its built-in trigger opens with `undefined`.
  const triggerInput = options.triggerInput ?? (options.load || options.key ? undefined : () => undefined as Input)
  const trigger = triggerInput
    ? bind(triggerInput)
    : useActionBinding({
      pending: false,
      invoke() {
        console.warn('Overlay triggers require useOverlay({ triggerInput }).')
        return Promise.resolve({ status: 'unavailable' })
      },
    })

  function detach(port: OverlayPort) {
    if (display.value !== port) return
    display.value = undefined
    available.value = false
    void close()
    if (closing.value) finishClose()
  }

  if (getCurrentScope()) onScopeDispose(() => {
    disposed = true
    if (display.value) detach(display.value)
  })

  const runtime: OverlayRuntime<Payload> = {
    view: computed(() => view.value),
    feedback: computed(() => feedback.value),
    messages,
    trigger,
    settling: computed(() => settling.value === 'working'),
    available: computed(() => available.value),
    attach(port) {
      if (display.value) {
        console.warn('An overlay controller can only be attached to one root.')
        return
      }
      if (disposed) return
      display.value = port
      available.value = port.available()
      return () => detach(port)
    },
    afterClose(port) {
      if (display.value === port && closing.value) finishClose()
    },
    availabilityChanged(port) {
      if (display.value !== port) return
      available.value = port.available()
      if (available.value) return
      if (requests.current || feedback.value) void close()
      if (closing.value) finishClose()
    },
  }

  return {
    open: computed(() => view.value.open),
    pending: computed(() => feedback.value?.status === 'pending' || settling.value !== undefined),
    error: computed(() => error.value),
    requestOpen: (...args) => start(args[0] as Input, args[1]),
    bind,
    closeAfter,
    close,
    [overlayRuntime]: runtime,
  }
}
