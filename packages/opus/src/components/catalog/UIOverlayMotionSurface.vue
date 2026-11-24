<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useOverlayLayoutMotion } from "./useOverlayLayoutMotion";

const props = withDefaults(defineProps<{
  open?: boolean;
  trackAnchor?: boolean;
  motion?: boolean;
}>(), { open: undefined, motion: true });
defineSlots<{ default(): unknown }>();
const layout = useTemplateRef<HTMLElement>("layout");
const surface = useTemplateRef<HTMLElement>("surface");
const motion = useOverlayLayoutMotion(() => layout.value, () => surface.value, {
  open: () => props.open ?? layout.value?.dataset.state !== "closed",
  trackAnchor: props.trackAnchor,
  enabled: () => props.motion,
});
defineExpose({
  get element() { return layout.value; },
  retarget: motion.retarget,
});
</script>

<template>
  <div ref="layout" class="ui-overlay-motion-layout">
    <div ref="surface" class="ui-overlay-motion-frame"><slot /></div>
  </div>
</template>

<style>
.ui-overlay-motion-layout {
  box-sizing: border-box;
}

.ui-overlay-motion-frame {
  box-sizing: border-box;
  min-inline-size: 0;
  min-block-size: 0;
  max-inline-size: inherit;
  max-block-size: inherit;
}
</style>
