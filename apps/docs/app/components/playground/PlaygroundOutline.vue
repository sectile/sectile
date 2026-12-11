<script setup lang="ts">
import { useScrollArea, useScrollSpy } from '@sectile/opus'
import { ChevronDown } from '@lucide/vue'
import { computed, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { PlaygroundOutlineLinks, usePlaygroundOutline, type PlaygroundOutlineHeading } from '~/utils/playground-outline'

const props = defineProps<{ content: HTMLElement | null }>()
const route = useRoute()
const initial = usePlaygroundOutline()
if (import.meta.server) initial.value = { path: route.path, headings: [] }
const headingSelector = '[data-playground-heading][id]'
const headings = shallowRef<PlaygroundOutlineHeading[]>()
const renderedHeadings = computed(() => headings.value ?? (initial.value?.path === route.path ? initial.value.headings : []))
const scroller = useTemplateRef<HTMLDivElement>('scroller')
const { scrollToElement } = useScrollArea(scroller)
const entries = useTemplateRef<HTMLDivElement>('entries')
const contentId = useId()
const expanded = ref(false)
const rail = shallowRef<{
  path: string
  length: number
  segments: Map<string, { start: number; end: number }>
}>()
const { activeId, headings: sections, visibleRange, markTarget } = useScrollSpy({ content: () => props.content, selector: headingSelector, trackHash: true })
// The indicator covers the part of the rail whose sections are on screen, from the viewport's top to its bottom.
const indicatorStyle = computed(() => {
  const range = visibleRange.value
  if (!rail.value || !range) return
  const { length, segments } = rail.value
  const count = sections.value.length
  const railPosition = (row: number) => {
    const clamped = Math.min(Math.max(row, 0), count)
    const index = Math.min(Math.floor(clamped), count - 1)
    const segment = segments.get(sections.value[index]?.id ?? '')
    return segment ? segment.start + (segment.end - segment.start) * (clamped - index) : undefined
  }
  const start = railPosition(range.start)
  const end = railPosition(range.end)
  if (start === undefined || end === undefined || end <= start) return
  return {
    strokeDasharray: `${end - start} ${length}`,
    strokeDashoffset: -start,
  }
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

function measureRail() {
  if (!entries.value) {
    rail.value = undefined
    return
  }
  const rows = Array.from(entries.value.querySelectorAll<HTMLAnchorElement>('a'), link => ({
    id: link.getAttribute('href')!.slice(1),
    x: link.offsetLeft + 1,
    top: link.offsetTop,
    bottom: link.offsetTop + link.offsetHeight,
  }))
  const first = rows[0]
  if (!first) {
    rail.value = undefined
    return
  }

  let { x, top: y } = first
  let length = 0
  const segments = new Map<string, { start: number; end: number }>()
  const path = [`M ${x} ${y}`]
  const lineTo = (nextX: number, nextY: number) => {
    if (nextX === x && nextY === y) return
    length += Math.hypot(nextX - x, nextY - y)
    path.push(`L ${nextX} ${nextY}`)
    x = nextX
    y = nextY
  }
  for (const [index, row] of rows.entries()) {
    const previous = rows[index - 1]
    const next = rows[index + 1]
    const start = length
    const entry = previous ? Math.min(Math.abs(row.x - previous.x) / 2, (row.bottom - row.top) / 4) : 0
    const exit = next ? Math.min(Math.abs(row.x - next.x) / 2, (row.bottom - row.top) / 4) : 0
    lineTo(row.x, row.top + entry)
    lineTo(row.x, row.bottom - exit)
    if (next && exit) lineTo((row.x + next.x) / 2, row.bottom)
    segments.set(row.id, { start, end: length })
  }
  rail.value = length > 0 ? { path: path.join(' '), length, segments } : undefined
}

watch(entries, (element, _previous, onCleanup) => {
  measureRail()
  if (!element) return
  const resize = new ResizeObserver(measureRail)
  resize.observe(element)
  onCleanup(() => resize.disconnect())
}, { flush: 'post' })
watch(headings, measureRail, { flush: 'post' })

watch(activeId, () => {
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
  <div class="playground-outline">
    <nav :key="route.path" aria-label="이 페이지" :data-playground-outline-empty="renderedHeadings.length ? undefined : ''">
      <h2 id="playground-outline-title" class="playground-outline__title">이 페이지</h2>
      <div class="playground-outline__disclosure">
        <div class="playground-outline__toggle">
          <UIButton class="opus-opening-trigger" size="sm" variant="ghost" block
            :aria-expanded="expanded" :aria-controls="contentId" @click="expanded = !expanded">
            이 페이지
            <template #trailing><span class="opus-inset-icon" aria-hidden="true"><ChevronDown class="opus-opening-chevron" /></span></template>
          </UIButton>
        </div>
        <div :id="contentId" class="playground-outline__content" :data-expanded="expanded || undefined">
          <div class="playground-outline__clip">
            <div ref="scroller" class="playground-outline__scroller">
              <div ref="entries" class="playground-outline__entries">
                <svg v-if="rail" class="playground-outline__rail" aria-hidden="true">
                  <path :d="rail.path" class="playground-outline__track" />
                  <path v-if="indicatorStyle" :d="rail.path" class="playground-outline__indicator" :style="indicatorStyle" />
                </svg>
                <PlaygroundOutlineLinks :headings="renderedHeadings" :active-id="activeId ?? undefined" @select="onOutlineClick" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </nav>
  </div>
</template>

<style scoped>
.playground-outline {
  display: flex;
  min-inline-size: 0;
}

.playground-outline nav {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-inline-size: 0;
}

.playground-outline__title {
  margin: 0 0 var(--opus-space-sm);
  font-size: var(--opus-font-size-metadata);
  font-weight: 700;
}

.playground-outline__disclosure {
  min-block-size: 0;
}

.playground-outline__scroller {
  max-block-size: max(0px, calc(var(--playground-outline-height) - 2.25rem));
  overflow-y: auto;
  padding: var(--opus-space-xs);
}

.playground-outline__entries,
.playground-outline :deep(ul) {
  position: relative;
}

.playground-outline__rail {
  position: absolute;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  fill: none;
  pointer-events: none;
}

.playground-outline__track {
  stroke: var(--opus-color-divider);
}

.playground-outline__indicator {
  stroke: var(--opus-color-accent);
  stroke-width: 2;
  stroke-linecap: round;
}

.playground-outline :deep(ul) {
  margin: 0;
  padding: 0;
  list-style: none;
}

.playground-outline :deep(li) {
  padding-inline-start: calc(var(--outline-depth) * var(--opus-space-md));
}

.playground-outline :deep(a) {
  display: block;
  padding: 0.3125rem var(--opus-space-xs) 0.3125rem var(--opus-space-md);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
  text-decoration: none;
  word-break: keep-all;
  overflow-wrap: anywhere;
  transition: color var(--opus-motion-fast) var(--opus-ease-out);
}

.playground-outline :deep(a:is(:hover, [aria-current])) {
  color: var(--opus-color-accent);
}

.playground-outline :deep(a:focus-visible) {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}

@container playground-document (inline-size < 65rem) {
  .playground-outline__disclosure {
    border: 1px solid var(--opus-color-divider);
    border-radius: var(--opus-radius-md);
  }

  .playground-outline__scroller {
    max-block-size: min(40dvh, 16rem);
  }
}
</style>
