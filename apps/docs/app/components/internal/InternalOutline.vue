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
/** Where the link of each heading stands in the list. */
const rows = shallowRef<Map<string, { top: number; bottom: number }>>()
const { activeID, headings: sections, visibleRange, markTarget } = useScrollSpy({ content: () => props.content, selector: headingSelector, trackHash: true })
// The window lies over the current section and the ones of which most is on screen.
const shownIDs = computed(() => {
  const range = visibleRange.value
  if (!range) return []
  const ids = sections.value.map(({ id }) => id)
  const active = ids.indexOf(activeID.value ?? '')
  let first = Math.round(range.start)
  let end = Math.round(range.end)
  if (active >= 0) {
    first = Math.min(first, active)
    end = Math.max(end, active + 1)
  }
  return ids.slice(Math.max(first, 0), Math.max(end, 0))
})
const windowStyle = computed(() => {
  const first = rows.value?.get(shownIDs.value[0] ?? '')
  const last = rows.value?.get(shownIDs.value.at(-1) ?? '')
  return first && last && { insetBlockStart: `${first.top}px`, blockSize: `${last.bottom - first.top}px` }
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

function measureRows() {
  rows.value = entries.value
    ? new Map(Array.from(entries.value.querySelectorAll('a'), link => [
        link.getAttribute('href')!.slice(1),
        { top: link.offsetTop, bottom: link.offsetTop + link.offsetHeight },
      ]))
    : undefined
}

watch(entries, (element, _previous, onCleanup) => {
  measureRows()
  if (!element) return
  const resize = new ResizeObserver(measureRows)
  resize.observe(element)
  onCleanup(() => resize.disconnect())
}, { flush: 'post' })
watch(headings, measureRows, { flush: 'post' })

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
              <div ref="entries" class="internal-outline__entries">
                <div v-if="windowStyle" class="internal-outline__window" :style="windowStyle" />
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
  /* In line with the text of the links. */
  margin: 0 0 var(--opus-space-xs) calc(var(--opus-space-xs) + var(--opus-space-sm));
  font-size: var(--opus-font-size-caption);
  font-weight: 700;
}

.internal-outline__disclosure {
  min-block-size: 0;
}

.internal-outline__scroller {
  max-block-size: max(0px, calc(var(--internal-outline-height) - 2.25rem));
  overflow-y: auto;
  padding: var(--opus-space-xs);
}

.internal-outline__entries,
.internal-outline :deep(ul) {
  position: relative;
}

.internal-outline__window {
  position: absolute;
  inset-inline: 0;
  box-sizing: border-box;
  /* Forced colors draw the transparent line. */
  border: 1px solid transparent;
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-accent-soft) border-box;
  pointer-events: none;
  transition:
    inset-block-start var(--opus-motion-standard) var(--opus-ease-out),
    block-size var(--opus-motion-standard) var(--opus-ease-out);
}

.internal-outline :deep(ul) {
  margin: 0;
  padding: 0;
  list-style: none;
}

.internal-outline :deep(li) {
  padding-inline-start: calc(var(--outline-depth) * var(--opus-space-md));
}

.internal-outline :deep(a) {
  display: block;
  padding: 0.3125rem var(--opus-space-sm);
  border-radius: var(--opus-radius-sm);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
  text-decoration: none;
  word-break: keep-all;
  overflow-wrap: anywhere;
  transition: var(--opus-transition-feedback);
}

.internal-outline :deep(a:is(:hover, [data-shown])) {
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
  }
}
</style>
