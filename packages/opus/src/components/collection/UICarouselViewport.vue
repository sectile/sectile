<script setup lang="ts">
import { CarouselViewport } from "@sectile/vue/carousel";
import { shallowRef, useTemplateRef, watch } from "vue";
import { actionElement } from "../headless/action.source";

const props = defineProps<{ active: string | null; animateSize: boolean }>();
const viewport = useTemplateRef("viewport");
const blockSize = shallowRef<string>();

watch([() => actionElement(viewport.value), () => props.active, () => props.animateSize], ([element, , animate], _, onCleanup) => {
  const view = element?.ownerDocument.defaultView;
  if (!element || !view || !animate) {
    blockSize.value = undefined;
    return;
  }

  const slide = element.querySelector<HTMLElement>(':scope > [data-part="track"] > [data-part="slide"][data-state="active"]');
  if (!slide) {
    blockSize.value = "0px";
    return;
  }

  const measure = () => { blockSize.value = view.getComputedStyle(slide).blockSize; };
  measure();
  if (!view.ResizeObserver) return;
  const observer = new view.ResizeObserver(measure);
  observer.observe(slide, { box: "border-box" });
  onCleanup(() => observer.disconnect());
}, { flush: "post" });
</script>

<template>
  <CarouselViewport ref="viewport" :data-ui-carousel-fit="animateSize || undefined"
    :style="blockSize ? { '--ui-carousel-block-size': blockSize } : undefined">
    <slot />
  </CarouselViewport>
</template>
