<script setup lang="ts">
import { createTransitionReporter, type TransitionHandler } from "../../component.transitions";
import { useScrollSpy, type ScrollSpyActiveIdTransitionContext, type ScrollSpySection, type ScrollToSectionOptions } from "./scroll.section-tracking";

type Transitions = { activeId: ScrollSpyActiveIdTransitionContext };
const props = defineProps<{
  sections: readonly ScrollSpySection[];
  root?: HTMLElement | null;
  content?: Element | null;
  trackHash?: boolean;
  transition?: TransitionHandler<Transitions>;
}>();
const report = createTransitionReporter<Transitions>(() => props.transition);
defineSlots<{
  default(state: { activeId: string | null; refresh(): void; markTarget(id: string): void;
    scrollToSection(id: string, options?: ScrollToSectionOptions): boolean }): unknown;
}>();

const { activeId, refresh, markTarget, scrollToSection } = useScrollSpy(() => props.sections, {
  root: () => props.root,
  content: () => props.content,
  trackHash: () => props.trackHash,
  onActiveIdChange: context => report({ name: "activeId", ...context }),
});
</script>

<template>
  <slot :active-id="activeId" :refresh="refresh" :mark-target="markTarget" :scroll-to-section="scrollToSection" />
</template>
