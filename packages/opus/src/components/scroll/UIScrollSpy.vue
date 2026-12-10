<script setup lang="ts">
import { useScrollSpy, type ScrollSpyActiveIdChange, type ScrollSpySection, type ScrollToSectionOptions } from './scroll-spy'

const props = defineProps<{
  sections: readonly ScrollSpySection[]
  root?: HTMLElement | null
  content?: Element | null
  trackHash?: boolean
}>()
const emit = defineEmits<{ activeIdChange: [change: ScrollSpyActiveIdChange] }>()
defineSlots<{
  default(state: { activeId: string | null; refresh(): void; markTarget(id: string): void
    scrollToSection(id: string, options?: ScrollToSectionOptions): boolean }): unknown
}>()

const { activeId, refresh, markTarget, scrollToSection } = useScrollSpy(() => props.sections, {
  root: () => props.root,
  content: () => props.content,
  trackHash: () => props.trackHash,
  onActiveIdChange: change => emit('activeIdChange', change),
})
</script>

<template>
  <slot :active-id="activeId" :refresh="refresh" :mark-target="markTarget" :scroll-to-section="scrollToSection" />
</template>
