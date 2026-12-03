<script setup lang="ts">
import { createComponentEvents, type ComponentEventSource } from "../../component-events";
import { useScrollSpy, type ScrollSpyActiveIdTransitionContext, type ScrollSpySection, type ScrollToSectionOptions } from "./scroll-section-tracking";

const props = defineProps<{
  sections: readonly ScrollSpySection[];
  root?: HTMLElement | null;
  content?: Element | null;
  trackHash?: boolean;
}>();
type Events = { "change:activeId": [context: ScrollSpyActiveIdTransitionContext] };
defineEmits<Events>();
const events = createComponentEvents<Events>();
defineExpose<ComponentEventSource<Events>>(events.source);
defineSlots<{
  default(state: { activeId: string | null; refresh(): void; markTarget(id: string): void;
    scrollToSection(id: string, options?: ScrollToSectionOptions): boolean }): unknown;
}>();

const { activeId, refresh, markTarget, scrollToSection } = useScrollSpy(() => props.sections, {
  root: () => props.root,
  content: () => props.content,
  trackHash: () => props.trackHash,
  onActiveIdChange: context => events.emit("change:activeId", context),
});
</script>

<template>
  <slot :active-id="activeId" :refresh="refresh" :mark-target="markTarget" :scroll-to-section="scrollToSection" />
</template>
