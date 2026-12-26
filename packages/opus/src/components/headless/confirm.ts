import type { AnchorElement } from '@sectile/vue/popover'
import { inject, onScopeDispose, provide, readonly, ref, shallowReadonly, shallowRef, type InjectionKey } from 'vue'
import { anchorElement } from './action-source'

export interface ConfirmOptions {
  title: string
  description: string
  trigger?: AnchorElement | null
}

export interface ConfirmActionOptions<Input> {
  /** Builds the title, description, and optional focus return target for this input. */
  createRequest: (input: Input) => ConfirmOptions
  /** Performs the work after confirmation. The action waits for asynchronous work. */
  execute: (input: Input) => unknown
}

export function createUIConfirmAction<Input>({ createRequest, execute }: ConfirmActionOptions<Input>) {
  return async (confirm: (options: ConfirmOptions) => Promise<boolean>, input: Input) => {
    if (!await confirm(createRequest(input))) return false
    await execute(input)
    return true
  }
}

function createConfirmation() {
  const open = ref(false)
  const request = shallowRef<Readonly<ConfirmOptions>>()
  let pending: { owner: symbol; resolve: (accepted: boolean) => void } | undefined

  function settle(accepted: boolean, owner?: symbol) {
    if (!pending || (owner && pending.owner !== owner)) return
    const { resolve } = pending
    pending = undefined
    open.value = false
    resolve(accepted)
  }

  function confirm(options: ConfirmOptions, owner: symbol) {
    if (pending || typeof document === 'undefined') return Promise.resolve(false)
    const trigger = options.trigger === undefined ? anchorElement(document.activeElement) ?? null : options.trigger
    request.value = { ...options, trigger }
    return new Promise<boolean>(resolve => {
      pending = { owner, resolve }
      open.value = true
    })
  }

  onScopeDispose(() => settle(false))
  return { open: readonly(open), request: shallowReadonly(request), confirm, settle }
}

const confirmationKey: InjectionKey<ReturnType<typeof createConfirmation>> = Symbol('UIConfirmation')

export function provideUIConfirmation() {
  const controller = createConfirmation()
  provide(confirmationKey, controller)
  return controller
}

export function useConfirm() {
  const controller = inject(confirmationKey)
  if (!controller) throw new Error('useConfirm requires UIConfirmProvider.')
  const owner = Symbol()
  let disposed = false
  onScopeDispose(() => {
    disposed = true
    controller.settle(false, owner)
  })
  return { confirm: (options: ConfirmOptions) => disposed ? Promise.resolve(false) : controller.confirm(options, owner) }
}
