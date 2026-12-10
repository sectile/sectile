import { computed, getCurrentInstance, shallowReadonly, shallowRef, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import { failResult, type Result } from '@sectile/core/result'
import {
  connectScrollSpy,
  getScrollSpyActiveHeading,
  getScrollSpyActiveProgress,
  type ScrollSpyConnection,
  type ScrollSpyErrorCode,
  type ScrollSpyHeading,
  type ScrollSpyOptions,
  type ScrollSpySnapshot,
} from '@sectile/dom/scroll-spy'
import { createComponentHandle } from './component-handle.js'
import { useHostActive } from './host-provider.js'
import { useConnectionLifetime } from './internal/connection-lifetime.js'

export type { ScrollSpyErrorCode, ScrollSpyHeading, ScrollSpyHeadingLevel, ScrollSpyNavigationOptions, ScrollSpySnapshot } from '@sectile/dom/scroll-spy'

export interface UseScrollSpyOptions extends Pick<ScrollSpyOptions, 'id' | 'levels' | 'selector' | 'offset'> {
  readonly content: Readonly<Ref<HTMLElement | null>>
  readonly scrollRoot?: Readonly<Ref<Document | HTMLElement | null>>
  readonly exclude?: Readonly<Ref<HTMLElement | null>>
  readonly active?: Readonly<Ref<boolean>>
}

type ScrollSpyMethods = Pick<ScrollSpyConnection, 'refresh' | 'scrollToHeading'>

export interface UseScrollSpyReturn extends ScrollSpyMethods {
  /** Undefined before mount, while inactive and after disconnecting the native owner. */
  readonly snapshot: Readonly<ShallowRef<ScrollSpySnapshot | undefined>>
  readonly activeHeading: ComputedRef<ScrollSpyHeading | undefined>
  /** How far the reading line has moved through the active heading, from 0 to 1. */
  readonly activeProgress: ComputedRef<number>
  readonly error: Readonly<ShallowRef<ScrollSpyErrorCode | undefined>>
}

type Input = readonly [HTMLElement | null, Document | HTMLElement | null | undefined, HTMLElement | undefined]

const disposed = (): Result<never, ScrollSpyErrorCode> => failResult('resource-rejection', 'dom.scroll-spy-disposed', 'No active ScrollSpy connection')

function projectMethods(current: () => ScrollSpyConnection | null): ScrollSpyMethods {
  return Object.freeze({
    refresh: () => current()?.refresh() ?? disposed(),
    scrollToHeading: (id, options) => current()?.scrollToHeading(id, options) ?? disposed(),
  })
}

export function useScrollSpy(options: UseScrollSpyOptions): UseScrollSpyReturn {
  if (!getCurrentInstance()) throw Object.assign(new TypeError('useScrollSpy requires component setup'), { code: 'vue.scroll-spy-scope-required' })
  const { id, offset, selector } = options
  const levels = options.levels?.slice()
  let sources: UseScrollSpyOptions | undefined = options
  let host: ReturnType<typeof useHostActive> | undefined = useHostActive()
  let alive = true
  let native: ScrollSpyConnection | undefined
  let epoch: object | undefined
  const snapshot = shallowRef<ScrollSpySnapshot>()
  const error = shallowRef<ScrollSpyErrorCode>()
  const activeHeading = computed(() => snapshot.value === undefined ? undefined : getScrollSpyActiveHeading(snapshot.value))
  const activeProgress = computed(() => snapshot.value === undefined ? 0 : getScrollSpyActiveProgress(snapshot.value))
  const handle = createComponentHandle<ScrollSpyConnection, ScrollSpyMethods>(projectMethods)

  const read = (): Input => {
    const enabled = alive && host?.value !== false && sources?.active?.value !== false
    return enabled
      ? [sources?.content.value ?? null, sources?.scrollRoot?.value, sources?.exclude?.value ?? undefined]
      : [null, undefined, undefined]
  }
  const release = (): void => {
    epoch = undefined
    handle.release()
    const held = native
    native = undefined
    try { held?.disconnect() }
    finally { snapshot.value = undefined; error.value = undefined }
  }
  const attach = ([content, scrollRoot, exclude]: Input): void => {
    if (!content || scrollRoot === null) return
    const token = {}
    epoch = token
    const result = connectScrollSpy({
      content, id,
      ...(scrollRoot === undefined ? {} : { scrollRoot }),
      ...(exclude === undefined ? {} : { exclude }),
      ...(levels === undefined ? {} : { levels }),
      ...(selector === undefined ? {} : { selector }),
      ...(offset === undefined ? {} : { offset }),
      onChange(value) {
        if (alive && epoch === token) {
          error.value = undefined
          if (alive && epoch === token) snapshot.value = value
        }
      },
      onError(failure) { if (alive && epoch === token) error.value = failure.code },
    })
    if (result.ok) {
      if (alive && epoch === token) { native = result.value; handle.set(native) }
      else result.value.disconnect()
    } else if (epoch === token) {
      epoch = undefined
      error.value = result.error.code
    }
  }

  useConnectionLifetime<Input>({
    read,
    equal: (next, previous) => next[0] === previous[0] && next[1] === previous[1] && next[2] === previous[2],
    connect: attach,
    disconnect: release,
    dispose() { alive = false; sources = undefined; host = undefined },
  })
  return Object.freeze({ ...handle.view, snapshot: shallowReadonly(snapshot), activeHeading, activeProgress, error: shallowReadonly(error) })
}
