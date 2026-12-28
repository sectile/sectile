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
// The sections of which most is on screen.
const shownIDs = computed(() => {
  const range = visibleRange.value
  return range ? sections.value.slice(Math.max(Math.round(range.start), 0), Math.max(Math.round(range.end), 0)).map(({ id }) => id) : []
})
// A long outline that opens around its marks would push the place of the reader out of its region, so that place stays where it is.
let held: { link: HTMLElement; middle: number } | undefined
let open = false

watch(() => route.path, () => { expanded.value = false })

function onOutlineClick(event: MouseEvent, id: string) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  markTarget(id)
}

function onOpen(event: PointerEvent | FocusEvent) {
  const link = event.type === 'focusin' && event.target instanceof HTMLAnchorElement
    ? event.target
    : entries.value?.querySelector<HTMLAnchorElement>('[aria-current="location"]')
  if (!open && link) held = { link, middle: middleOf(link) }
  open = true
}

function middleOf(link: HTMLElement) {
  const { top, height } = link.getBoundingClientRect()
  return top + height / 2
}

function onClose() {
  held = undefined
  open = false
}

function keepPlace() {
  if (held && scroller.value) scroller.value.scrollTop += middleOf(held.link) - held.middle
}

function onOpened(event: TransitionEvent) {
  if (event.propertyName === 'grid-template-rows') held = undefined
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

watch(entries, (element, _previous, onCleanup) => {
  if (!element) return
  const resize = new ResizeObserver(keepPlace)
  resize.observe(element)
  onCleanup(() => resize.disconnect())
}, { flush: 'post' })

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
  <div class="internal-outline" @pointerenter="onOpen" @pointerleave="onClose" @focusin="onOpen" @focusout="onClose">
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
              <div ref="entries" class="internal-outline__entries" @transitionend="onOpened">
                <InternalOutlineLinks :headings="renderedHeadings" :activeID="activeID ?? undefined" :shownIDs @select="onOutlineClick" />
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
  padding-block: var(--opus-space-sm);
}

.internal-outline :deep(ul) {
  margin: 0;
  padding: 0;
  list-style: none;
}

.internal-outline :deep(a) {
  position: relative;
  display: grid;
  grid-template: 1fr / minmax(0, 1fr);
  align-content: center;
  padding: 0.3125rem 0 0.3125rem calc(2rem + var(--outline-depth) * var(--opus-space-sm));
  border-radius: var(--opus-radius-xs);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
  text-decoration: none;
  word-break: keep-all;
  overflow-wrap: anywhere;
  transition:
    grid-template-rows var(--opus-motion-standard) var(--opus-ease-out),
    padding-block var(--opus-motion-standard) var(--opus-ease-out),
    var(--opus-transition-feedback);
}

/* The mark of a heading, longer for a higher level and the longest for the current one. */
.internal-outline :deep(a::before) {
  position: absolute;
  inset-block-start: calc(50% - 1px);
  inset-inline-start: 0;
  inline-size: calc(1rem - var(--outline-depth) * 0.375rem);
  border-block-start: 2px solid var(--opus-color-border);
  border-radius: 1px;
  content: "";
  transition:
    inline-size var(--opus-motion-standard) var(--opus-ease-out),
    var(--opus-transition-feedback);
}

.internal-outline :deep(a[data-shown]::before) {
  border-color: color-mix(in srgb, var(--opus-color-accent-line) 50%, transparent);
}

.internal-outline :deep(a[aria-current]::before) {
  inline-size: 1.5rem;
  border-color: var(--opus-color-accent-line);
}

.internal-outline :deep(a > span) {
  align-self: center;
  min-block-size: 0;
  transition:
    opacity var(--opus-motion-standard) var(--opus-ease-out),
    translate var(--opus-motion-standard) var(--opus-ease-out);
}

.internal-outline :deep(a:is(:hover, [aria-current])) {
  color: var(--opus-color-accent-ink);
}

/* Beside the page only the marks and the current heading show until a pointer or the keyboard comes. A finger cannot ask for the rest, so it has them all. */
@media (hover: hover) {
  @container internal-document (inline-size >= 65rem) {
    /* The marks of a long page move together, so that all of them are in view. An open row keeps this height too: a list
       that gets lower while it opens would leave the pointer and close again. */
    .internal-outline :deep(a) {
      min-block-size: min(0.8125rem, calc((var(--internal-outline-height) - 3.5rem) / var(--outline-count)));
    }

    .internal-outline:not(:hover, :has(:focus-visible)) .internal-outline__scroller {
      overflow: hidden;
    }

    .internal-outline:not(:hover, :has(:focus-visible)) :deep(a) {
      grid-template-rows: 0fr;
      padding-block: 0;
    }

    .internal-outline:not(:hover, :has(:focus-visible)) :deep(a:not([aria-current]) > span) {
      opacity: 0;
      translate: calc(-0.375rem * var(--opus-direction, 1));
    }
  }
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
    padding: var(--opus-space-xs) var(--opus-space-sm);
  }
}
</style>
