import { useScrollSpy as useNativeScrollSpy, type ScrollSpyHeading, type ScrollSpyHeadingLevel } from '@sectile/vue/scroll-spy'
import { computed, onMounted, onScopeDispose, readonly, ref, toValue, useId, watch, type MaybeRefOrGetter } from 'vue'
import type { StateChange } from '../../component.contracts'

export type { ScrollSpyHeading, ScrollSpyHeadingLevel }

export interface ScrollSpyOptions {
  /** The scrolling element. The document scrolls when it is omitted; a ref waits while it is null. */
  root?: MaybeRefOrGetter<HTMLElement | null | undefined>
  /** The element that holds the sections. Defaults to the root, or to the document body. */
  content?: MaybeRefOrGetter<HTMLElement | null | undefined>
  /** Track the elements matching this selector, such as `section[id]`, instead of headings. Read once. */
  selector?: string
  /** Heading levels to track when there is no selector. Defaults to 2 and 3. Read once. */
  levels?: readonly ScrollSpyHeadingLevel[]
  /** Pixels covered at the top of the scrollport. Defaults to the root's `scroll-padding-top`. Read once. */
  offset?: number
  /** Hold the section named by the URL hash until it scrolls out of view. */
  trackHash?: MaybeRefOrGetter<boolean>
  onActiveIdChange?: (change: ScrollSpyActiveIdChange) => void
}

export interface ScrollSpyActiveIdChange extends StateChange<string | null, 'tracking' | 'target'> {}

/** The scrollport's extent in section units: section `i` spans `[i, i + 1)` and the article ends at the section count. */
export interface ScrollSpyVisibleRange {
  readonly start: number
  readonly end: number
}

export interface ScrollToSectionOptions {
  behavior?: ScrollBehavior
  focus?: boolean
}

export function useScrollSpy(options: ScrollSpyOptions = {}) {
  const root = options.root
  const spy = useNativeScrollSpy({
    id: useId(),
    content: computed(() => toValue(options.content) ?? toValue(root)
      ?? (root === undefined && typeof window !== 'undefined' ? window.document.body : null)),
    ...(root === undefined ? {} : { scrollRoot: computed(() => toValue(root) ?? null) }),
    ...(options.selector === undefined ? {} : { selector: options.selector }),
    ...(options.levels === undefined ? {} : { levels: options.levels }),
    ...(options.offset === undefined ? {} : { offset: options.offset }),
  })
  const headings = computed(() => spy.snapshot.value?.headings ?? [])
  // A chosen section stays active while it is in view, even when it cannot reach the reading line.
  const target = ref<string>()
  let targetSeen = false
  const targetIndex = computed(() => target.value === undefined ? -1 : headings.value.findIndex(({ id }) => id === target.value))
  const targetVisible = computed(() => {
    const snapshot = spy.snapshot.value
    return snapshot !== undefined && targetIndex.value >= snapshot.first && targetIndex.value <= snapshot.last && targetIndex.value >= 0
  })
  watch(targetVisible, visible => {
    if (visible) targetSeen = true
    else if (targetSeen) target.value = undefined
  })
  const held = computed(() => targetVisible.value && spy.activeHeading.value?.id !== target.value)
  const activeId = computed(() => held.value ? target.value! : spy.activeHeading.value?.id ?? null)
  const sectionProgress = computed(() => held.value ? 0.5 : spy.activeProgress.value)
  const visibleRange = computed((): ScrollSpyVisibleRange | undefined => {
    const snapshot = spy.snapshot.value
    if (snapshot === undefined || snapshot.first < 0) return undefined
    return { start: snapshot.start, end: snapshot.end }
  })

  watch(activeId, (current, previous) => {
    options.onActiveIdChange?.({ previous, current, reason: current !== null && current === target.value ? 'target' : 'tracking' })
  })

  function markTarget(id: string) {
    target.value = id
    targetSeen = targetVisible.value
  }

  function scrollToSection(id: string, { behavior = 'instant', focus = false }: ScrollToSectionOptions = {}) {
    const result = spy.scrollToHeading(id, { behavior, focus })
    if (!result.ok || !result.value) return false
    markTarget(id)
    return true
  }

  function syncHash() {
    const hash = window.location.hash.slice(1)
    if (!hash) return
    const heading = headings.value.find(({ id }) => encodeURIComponent(id) === hash || id === hash)
    if (heading) markTarget(heading.id)
  }

  let listening = false
  function listen(enabled: boolean) {
    if (enabled === listening || typeof window === 'undefined') return
    listening = enabled
    if (enabled) window.addEventListener('hashchange', syncHash)
    else window.removeEventListener('hashchange', syncHash)
  }
  onMounted(() => {
    watch(() => toValue(options.trackHash) === true, enabled => {
      listen(enabled)
      if (enabled) syncHash()
    }, { immediate: true })
    // Headings arrive after the native owner connects, so read the initial hash again then.
    watch(headings, () => { if (listening && target.value === undefined) syncHash() })
  })
  onScopeDispose(() => listen(false))

  return {
    activeId: readonly(activeId),
    sectionProgress: readonly(sectionProgress),
    visibleRange: readonly(visibleRange),
    headings,
    error: spy.error,
    refresh: () => { spy.refresh() },
    scrollToSection,
    markTarget,
  }
}
