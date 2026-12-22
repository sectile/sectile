<script setup lang="ts">
import { useScrollSpy, type ScrollSpyActiveIDChange, type ScrollSpyHeading, type ScrollSpyHeadingLevel, type ScrollToSectionOptions } from './scroll-spy'

const props = defineProps<{
  root?: HTMLElement | null
  content?: HTMLElement | null
  selector?: string
  levels?: readonly ScrollSpyHeadingLevel[]
  offset?: number
  trackHash?: boolean
}>()
const emit = defineEmits<{ activeIDChange: [change: ScrollSpyActiveIDChange] }>()
defineSlots<{
  default(state: { activeID: string | null; headings: readonly ScrollSpyHeading[]; refresh(): void; markTarget(id: string): void
    scrollToSection(id: string, options?: ScrollToSectionOptions): boolean }): unknown
}>()

const { activeID, headings, refresh, markTarget, scrollToSection } = useScrollSpy({
  ...(props.root === undefined ? {} : { root: () => props.root }),
  content: () => props.content,
  ...(props.selector === undefined ? {} : { selector: props.selector }),
  ...(props.levels === undefined ? {} : { levels: props.levels }),
  ...(props.offset === undefined ? {} : { offset: props.offset }),
  trackHash: () => props.trackHash,
  onActiveIDChange: change => emit('activeIDChange', change),
})
</script>

<template>
  <slot :activeID="activeID" :headings="headings" :refresh="refresh" :mark-target="markTarget" :scroll-to-section="scrollToSection" />
</template>
