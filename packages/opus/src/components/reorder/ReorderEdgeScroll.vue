<script setup lang="ts">
import { watchEffect } from "vue";

const props = defineProps<{
  viewport: HTMLElement | null;
  x: number | undefined;
  y: number | undefined;
  refreshDropTarget: () => void;
}>();

watchEffect((onCleanup) => {
  const { viewport, x, y } = props;
  if (!viewport || x === undefined || y === undefined) return;

  let frame: number;
  const scroll = () => {
    const bounds = viewport.getBoundingClientRect();
    if (x < bounds.left || x > bounds.right || y < bounds.top - 16 || y > bounds.bottom + 16) return;
    const edge = Math.min(28, bounds.width / 3);
    const delta = x < bounds.left + edge ? x - bounds.left - edge : Math.max(0, x - bounds.right + edge);
    const previous = viewport.scrollLeft;
    viewport.scrollLeft += Math.sign(delta) * Math.min(12, Math.abs(delta) / 2);
    if (viewport.scrollLeft === previous) return;
    props.refreshDropTarget();
    frame = requestAnimationFrame(scroll);
  };
  frame = requestAnimationFrame(scroll);
  onCleanup(() => cancelAnimationFrame(frame));
}, { flush: "post" });
</script>

<template>{{ null }}</template>
