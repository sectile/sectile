import { computed, inject, onBeforeUnmount, onBeforeUpdate, onMounted, provide, shallowReactive, shallowRef, watch, type InjectionKey, type Ref } from 'vue'

/** Screen widths the app shares with its components. */
export interface ScreenOptions {
  /** The widest screen that counts as narrow, as a CSS length. Default `36rem`. */
  readonly narrow?: string
}

/** What a popup reads about its own root to draw the parts of a sheet. */
export interface OverlaySheet {
  /** The root has `sheet` set, so the popup keeps room for a backdrop in both presentations. */
  readonly capable: boolean
  /** The popup is a sheet now, also while that sheet leaves. */
  readonly presented: boolean
}

const narrowScreen: InjectionKey<Readonly<Ref<string>>> = Symbol('OpusNarrowScreen')
/** Provided by every root that can switch, so a nested popup never reads an outer root. */
export const overlaySheet: InjectionKey<OverlaySheet> = Symbol('OpusOverlaySheet')

const useNarrowLength = () => inject(narrowScreen, undefined)

export function provideScreens(screens: () => ScreenOptions | undefined) {
  const enclosing = useNarrowLength()
  provide(narrowScreen, computed(() => screens()?.narrow ?? enclosing?.value ?? '36rem'))
}

/**
 * Turns the `sheet` option of a component into the `sheet` prop of its Sectile root: true only on a narrow screen. The
 * screen is read when the overlay opens and followed while it is open, never before mount.
 */
export function provideOverlaySheet(options: {
  /** The option as given; undefined when it is not set at all. */
  wanted(): boolean | undefined
  /** The open state the component passes to its root; undefined leaves it to the root. */
  open?(): boolean | undefined
  defaultOpen?: boolean | undefined
}) {
  const length = useNarrowLength()
  const narrow = shallowRef(false)
  const state = shallowReactive({ capable: false, presented: false })
  provide(overlaySheet, state)
  let localOpen = options.defaultOpen === true
  let mounted = false
  let query: MediaQueryList | undefined

  const match = () => typeof matchMedia === 'function' ? matchMedia(`(width <= ${length?.value ?? '36rem'})`) : undefined
  const read = () => { if (query) narrow.value = query.matches }
  function release() {
    query?.removeEventListener('change', read)
    query = undefined
  }
  function follow() {
    if (!mounted || !options.wanted() || !(options.open?.() ?? localOpen)) return release()
    if (query) return
    query = match()
    query?.addEventListener('change', read)
    read()
  }
  onMounted(() => { mounted = true; follow() })
  onBeforeUpdate(follow)
  onBeforeUnmount(release)
  watch(() => length?.value, () => { release(); follow() })

  return {
    /** Props for the root; read them while rendering. */
    bindings() {
      const wanted = options.wanted()
      state.capable = wanted !== undefined
      return wanted === undefined ? {} : {
        sheet: wanted && narrow.value,
        // The first painted frame of an opening already has its shape.
        onOpenChangeRequest(details: { readonly open: boolean }) { if (details.open && options.wanted()) narrow.value = match()?.matches === true },
        'onUpdate:open': (open: boolean) => { localOpen = open; follow() },
      }
    },
    present,
    /** The root's default slot, which hands its values to `present` first. */
    slot<State, Result>(render: ((values: State) => Result) | undefined) {
      return (values: State) => {
        present(values)
        return render?.(values)
      }
    },
  }

  /** Takes the root's own `sheet` slot value before the popup in that slot renders. */
  function present(values: unknown) {
    state.presented = (values as { readonly sheet?: boolean } | undefined)?.sheet === true
  }
}
