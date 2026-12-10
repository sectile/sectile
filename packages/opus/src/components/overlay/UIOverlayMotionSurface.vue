<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useOverlayLayoutMotion } from "./overlay.layout-motion";
import OverlayMoveControls from "./OverlayMoveControls.vue";

const props = withDefaults(defineProps<{
  /** Run layout transitions while the overlay is open. Bind its visibility separately. */
  open?: boolean;
  /** Track placement changes while open, including movement of the positioner. */
  trackAnchor?: boolean;
  motion?: boolean;
  movable?: boolean;
  moveLabel?: string;
}>(), { open: undefined, motion: true });
defineSlots<{ default(): unknown }>();
const layout = useTemplateRef<HTMLElement>("layout");
const surface = useTemplateRef<HTMLElement>("surface");
const motion = useOverlayLayoutMotion(() => layout.value, () => surface.value, {
  open: () => props.open ?? layout.value?.dataset.state !== "closed",
  trackAnchor: () => Boolean(props.trackAnchor),
  retargetOnStyleChange: true,
  enabled: () => props.motion,
});
defineExpose({
  get element() { return layout.value; },
  retarget: motion.retarget,
});
</script>

<template>
  <div ref="layout" class="ui-overlay-motion-layout">
    <div ref="surface" class="ui-overlay-motion-frame">
      <OverlayMoveControls v-if="movable && !trackAnchor && open !== false" :layout="layout" :label="moveLabel" :take-offset="motion.takeOffset" />
      <slot />
    </div>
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
