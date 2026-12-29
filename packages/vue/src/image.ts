import {
  computed, defineComponent, getCurrentInstance, inject, isRef, onMounted, provide, shallowReadonly, shallowRef,
  type ComputedRef, type InjectionKey, type Ref, type ShallowRef, type SlotsType, type VNodeChild,
} from 'vue'
import { connectImage, createImageGroup, type ImageConnection, type ImageErrorCode, type ImageGroup as Group, type ImageSnapshot } from '@sectile/dom/image'
import { useConnectionLifetime } from './internal/connection-lifetime.js'

export type { ImageErrorCode, ImageSnapshot, ImageStatus } from '@sectile/dom/image'
/** Request attributes rendered by the caller; observation never writes them. */
export interface ImageSource {
  readonly src?: string | undefined
  readonly srcset?: string | undefined
  readonly sizes?: string | undefined
  readonly crossOrigin?: string | null | undefined
  readonly referrerPolicy?: string | undefined
}
export interface UseImageOptions {
  readonly element: Readonly<Ref<HTMLImageElement | null>>
  readonly source: () => ImageSource
  readonly active?: Readonly<Ref<boolean>>
}
export interface UseImageReturn {
  /** Undefined before mount, while inactive, and after the owning scope retires. */
  readonly snapshot: Readonly<ShallowRef<ImageSnapshot | undefined>>
  /** Native connection admission failure; not an automatic retry or image status. */
  readonly error: Readonly<ShallowRef<ImageErrorCode | undefined>>
  /** Whether the image waits for the others of its `ImageGroup`. Hide it for as long, also in the markup of a server. */
  readonly held: ComputedRef<boolean>
}
type ImageInput = readonly [HTMLImageElement | null, boolean, string | undefined, string | undefined,
  string | undefined, string | null | undefined, string | undefined]
const sameInput = (a: ImageInput | undefined, b: ImageInput | undefined): boolean => a !== undefined && b !== undefined
  && a.every((value, index) => Object.is(value, b[index]))

const imageGroupKey: InjectionKey<Group> = Symbol('SectileImageGroup')

/**
 * Shows the images in it together: once each of them has come or failed, or three seconds after the first. It takes in
 * every image that is observed by `useImage`, and renders no element of its own.
 */
export const ImageGroup = /* @__PURE__ */ defineComponent({
  name: 'SectileImageGroup',
  inheritAttrs: false,
  slots: Object as SlotsType<{ default: () => VNodeChild }>,
  setup(_props, { slots }) {
    provide(imageGroupKey, createImageGroup())
    return (): VNodeChild => slots['default']?.()
  },
})

/** Component-scoped shallow publication over the canonical DOM image owner. */
export function useImage(options: UseImageOptions): UseImageReturn {
  const instance = getCurrentInstance()
  if (!instance) throw Object.assign(new TypeError('useImage requires component setup'), { code: 'vue.image-scope-required' })
  if (!isRef(options.element) || typeof options.source !== 'function'
    || options.active !== undefined && (!isRef(options.active) || typeof options.active.value !== 'boolean')) {
    throw Object.assign(new TypeError('useImage requires an element ref, source getter and optional active ref'), { code: 'vue.image-invalid' })
  }
  let element: UseImageOptions['element'] | undefined = options.element
  let source: UseImageOptions['source'] | undefined = options.source
  let active: UseImageOptions['active'] = options.active
  let alive = true, native: ImageConnection | undefined, epoch: object | undefined
  const group = inject(imageGroupKey, undefined)
  // Vue has given the component the node that it hydrates; a component that it mounts has none yet.
  let prerendered = instance.vnode.el !== null
  // Until the image is observed, it is hidden wherever it could be held back, so that it does not show and go again.
  const waiting = shallowRef(group !== undefined)
  const snapshot = shallowRef<ImageSnapshot>(), error = shallowRef<ImageErrorCode>()
  const held = computed(() => snapshot.value?.held ?? waiting.value)
  const read = (): ImageInput => {
    const image = element?.value ?? null, enabled = alive && active?.value !== false
    const value = enabled && image ? source?.() : undefined
    return [image, enabled, value?.src, value?.srcset,
      value?.sizes, value?.crossOrigin, value?.referrerPolicy]
  }
  const release = (): void => {
    epoch = undefined
    const connection = native; native = undefined
    try { connection?.disconnect() }
    finally { snapshot.value = undefined; error.value = undefined }
  }
  const attach = ([image, enabled]: ImageInput): void => {
    if (!enabled || !image) return
    const token = {}; epoch = token
    const result = connectImage({ element: image, group, prerendered, onChange(value) {
      if (alive && epoch === token) snapshot.value = value
    } })
    if (result.ok) {
      if (alive && epoch === token) native = result.value
      else result.value.disconnect()
    } else if (epoch === token) { epoch = undefined; error.value = result.error.code }
  }
  useConnectionLifetime<ImageInput>({ read, equal: sameInput, connect: attach, disconnect: release, dispose() {
    alive = false; element = undefined; source = undefined; active = undefined
  } })
  onMounted(() => { waiting.value = false; prerendered = false })
  return Object.freeze({ snapshot: shallowReadonly(snapshot), error: shallowReadonly(error), held })
}
