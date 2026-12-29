<script setup lang="ts">
import { useScrollArea, useScrollSpy } from '@sectile/opus'
import { ChevronDown } from '@lucide/vue'
import { computed, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { InternalOutlineLinks, useInternalOutline, type InternalOutlineHeading } from '~/utils/internal-outline'

const props = defineProps<{ content: HTMLElement | null }>()
const route = useRoute()
const initial = useInternalOutline()
if (import.meta.server) initial.value = { path: route.path, headings: [] }
const headingSelector = '[data-internal-heading][id]'
const headings = shallowRef<InternalOutlineHeading[]>()
const renderedHeadings = computed(() => headings.value ?? (initial.value?.path === route.path ? initial.value.headings : []))
const scroller = useTemplateRef<HTMLDivElement>('scroller')
const { scrollToElement } = useScrollArea(scroller)
const entries = useTemplateRef<HTMLDivElement>('entries')
const contentID = useId()
const expanded = ref(false)
const { activeID, headings: sections, visibleRange, markTarget } = useScrollSpy({ content: () => props.content, selector: headingSelector, trackHash: true })
/** The place of the current heading in the list. */
const focus = computed(() => {
  const index = renderedHeadings.value.findIndex(({ id }) => id === activeID.value)
  return index < 0 ? undefined : index
})
/** How near each section on screen is to the current one: 1 at the current section and 0 a screen away from it. */
const nearness = shallowRef<ReadonlyMap<string, number>>()

watch([visibleRange, activeID], ([range, current]) => {
  if (!range || !current) {
    nearness.value = undefined
    return
  }
  const first = Math.floor(range.start)
  const placeOf = (id: string) => Math.max(0, document.getElementById(id)?.getBoundingClientRect().top ?? 0) / window.innerHeight
  const place = placeOf(current)
  nearness.value = new Map(sections.value.slice(first, Math.ceil(range.end)).map(({ id }, offset) => {
    // A section that leaves at the top counts for no more than the part that is left of it.
    const left = first + offset + 1 - range.start
    return [id, id === current ? 1 : Math.max(0, Math.min(left, 1 - Math.abs(placeOf(id) - place)))]
  }))
})

watch(() => route.path, () => { expanded.value = false })

function onOutlineClick(event: MouseEvent, id: string) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  markTarget(id)
}

watch(() => props.content, (content, _previous, onCleanup) => {
  if (!content) {
    headings.value = undefined
    return
  }
  const collectHeadings = () => {
    headings.value = Array.from(content.querySelectorAll<HTMLElement>(headingSelector), element => ({
      id: element.id,
      text: element.textContent?.trim() ?? '',
      level: Number(element.tagName.slice(1)),
    }))
  }
  collectHeadings()
  const containsHeading = (node: Node) => node instanceof Element
    && (node.matches(headingSelector) || node.querySelector(headingSelector))
  const observer = new MutationObserver(records => {
    if (records.some(record => {
      const target = record.target instanceof Element ? record.target : record.target.parentElement
      return target?.closest(headingSelector)
        || [...record.addedNodes, ...record.removedNodes].some(containsHeading)
    })) collectHeadings()
  })
  observer.observe(content, { childList: true, subtree: true, characterData: true })
  onCleanup(() => observer.disconnect())
}, { flush: 'post', immediate: true })

watch(activeID, () => {
  const viewport = scroller.value
  const link = entries.value?.querySelector<HTMLAnchorElement>('[aria-current="location"]')
  if (!viewport || !link || viewport.scrollHeight <= viewport.clientHeight) return
  const visible = viewport.getBoundingClientRect()
  const target = link.getBoundingClientRect()
  if (target.top >= visible.top && target.bottom <= visible.bottom) return
  scrollToElement(link, { axis: 'vertical', align: 'center', behavior: 'smooth' })
}, { flush: 'post' })
</script>

<template>
  <div class="internal-outline">
    <nav :key="route.path" aria-label="이 페이지" :data-internal-outline-empty="renderedHeadings.length ? undefined : ''">
      <h2 id="internal-outline-title" class="internal-outline__title">이 페이지</h2>
      <div class="internal-outline__disclosure">
        <div class="internal-outline__toggle">
          <UIButton class="opus-opening-trigger" size="sm" variant="ghost" block
            :aria-expanded="expanded" :aria-controls="contentID" @click="expanded = !expanded">
            이 페이지
            <template #trailing><span class="opus-inset-icon" aria-hidden="true"><ChevronDown class="opus-opening-chevron" /></span></template>
          </UIButton>
        </div>
        <div :id="contentID" class="internal-outline__content" :data-expanded="expanded || undefined">
          <div class="internal-outline__clip">
            <div ref="scroller" class="internal-outline__scroller">
              <div ref="entries" class="internal-outline__entries" :data-focused="focus === undefined ? undefined : ''" :style="{ '--outline-focus': focus }">
                <InternalOutlineLinks :headings="renderedHeadings" :active-id="activeID ?? undefined" :nearness @select="onOutlineClick" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </nav>
  </div>
</template>

<style scoped>
.internal-outline {
  display: flex;
  min-inline-size: 0;
}

.internal-outline nav {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-inline-size: 0;
}

.internal-outline__title {
  margin: 0 0 var(--opus-space-xs);
  font-size: var(--opus-font-size-caption);
  font-weight: 700;
}

.internal-outline__disclosure {
  min-block-size: 0;
}

.internal-outline__scroller {
  max-block-size: max(0px, calc(var(--internal-outline-height) - 2.25rem));
  overflow-y: auto;
  /* The text is in line with the title, and the focus ring of a link has room beside it. */
  margin-inline-start: calc(-1 * var(--opus-space-sm));
  padding-block: var(--opus-space-xs);
}

.internal-outline :deep(ul) {
  margin: 0;
  padding: 0;
  list-style: none;
}

.internal-outline :deep(a) {
  display: grid;
  padding: 0.3125rem 0 0.3125rem calc(var(--opus-space-sm) + var(--outline-depth) * var(--opus-space-md));
  border-radius: var(--opus-radius-xs);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
  text-decoration: none;
  word-break: keep-all;
  overflow-wrap: anywhere;
}

/* The width leaves room for the largest size, so that no name wraps anew or leaves the list when it grows. */
.internal-outline :deep(a > span) {
  max-inline-size: calc(100% / 1.14);
  transform-origin: left center;
  transition:
    scale var(--opus-motion-standard) var(--opus-ease-out),
    opacity var(--opus-motion-standard) var(--opus-ease-out),
    var(--opus-transition-feedback);
}

.internal-outline :deep([data-section] > a) {
  font-weight: var(--opus-font-weight-semibold);
}

/* The names of the sections on screen take the accent by their nearness to the current one. The others get a little
   smaller and paler with the distance from it. */
.internal-outline__entries[data-focused] :deep(a:not([aria-current]) > span) {
  --outline-far: max(var(--outline-focus) - var(--outline-index), var(--outline-index) - var(--outline-focus));

  color: color-mix(in srgb, var(--opus-color-accent-ink) calc(var(--outline-near, 0) * 100%), var(--opus-color-text-muted));
  opacity: min(1, max(0.86, 1 - var(--outline-far) * 0.035) + var(--outline-near, 0));
  scale: min(1, max(0.95, 1 - var(--outline-far) * 0.0125) + var(--outline-near, 0));
}

.internal-outline :deep(a[aria-current] > span) {
  scale: 1.14;
}

.internal-outline :deep(a:is(:hover, [aria-current]) > span) {
  --outline-near: 1;

  color: var(--opus-color-accent-ink);
}

.internal-outline :deep(a:focus-visible) {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}

@container internal-document (inline-size < 65rem) {
  .internal-outline__disclosure {
    border: 1px solid var(--opus-color-divider);
    border-radius: var(--opus-radius-md);
  }

  .internal-outline__scroller {
    max-block-size: min(40dvh, 16rem);
    margin-inline-start: 0;
    padding: var(--opus-space-xs);
  }
}
</style>
