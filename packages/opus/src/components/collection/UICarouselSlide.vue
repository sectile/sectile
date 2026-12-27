<script setup lang="ts">
import { CarouselSlide, type CarouselSlideProps } from '@sectile/vue/carousel'
import { useAppearanceMotion } from '../shared/appearance.motion'
import { definedProps } from '../shared/control.attributes'

const { forcePresent = true, unmountOnExit = false, ...props } = defineProps<CarouselSlideProps & { unmountOnExit?: boolean }>()
const motion = useAppearanceMotion(() => unmountOnExit || !forcePresent)
</script>

<template>
  <CarouselSlide v-bind="{ ...definedProps(props), ...motion }" :force-present="forcePresent && !unmountOnExit" v-slot="state">
    <slot v-if="!unmountOnExit || state.present" v-bind="state" />
  </CarouselSlide>
</template>

<style>
[data-scope="carousel"][data-part="root"] {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto auto minmax(0, 1fr);
  align-items: center;
  gap: var(--opus-space-xs);
  inline-size: min(100%, 26rem);
  min-inline-size: 0;
}

[data-scope="carousel"][data-part="root"] > :is([data-part="viewport"], [data-part="track"]) {
  grid-area: 1 / 1 / 2 / -1;
  min-inline-size: 0;
}

[data-scope="carousel"][data-part="viewport"] {
  overflow: clip;
}

[data-opus-carousel-fit] {
  block-size: var(--opus-carousel-block-size, auto);

  &[data-animated] { transition: block-size var(--opus-motion-standard) var(--opus-ease-out); }

  > [data-part="track"] > [data-part="slide"] {
    align-self: start;
    box-sizing: border-box;
  }
}

[data-scope="carousel"][data-part="track"] {
  display: grid;
}

[data-scope="carousel"][data-part="slide"] {
  grid-area: 1 / 1;
  min-block-size: 8rem;
  display: grid;
  align-content: center;
  gap: var(--opus-space-xs);
  padding: var(--opus-space-md);
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-surface-readonly);
  overflow-wrap: anywhere;
  transition: opacity var(--opus-motion-standard) var(--opus-ease-out);

  > strong { font-weight: var(--opus-font-weight-semibold); }

  /* A picture that is all there is fills the slide. */
  &:has(> .opus-image:only-child) { padding: 0; }
  > .opus-image:only-child { border-radius: max(0px, calc(var(--opus-radius-lg) - 1px)); }
}

[data-scope="carousel"][data-part="slide"][data-state="inactive"] {
  opacity: 0;
  visibility: visible;
  pointer-events: none;
}

[data-scope="carousel"][data-part="slide"][hidden] {
  display: none;
}

@starting-style {
  [data-scope="carousel"][data-part="slide"][data-state="active"][data-opus-motion-from-hidden][data-opus-motion-ready] {
    opacity: 0;
  }
}

[data-scope="carousel"][data-part="root"] > [data-part="previous"] { grid-area: 2 / 2; }
[data-scope="carousel"][data-part="root"] > [data-part="next"] { grid-area: 2 / 4; }
[data-scope="carousel"][data-part="root"] > [data-part="pause"] {
  grid-area: 2 / 5;
  justify-self: end;
}

[data-scope="carousel"][data-part="indicator-group"] {
  grid-area: 2 / 3;
  display: flex;
  justify-content: center;
}

[data-scope="carousel"][data-part="indicator"]:empty {
  display: grid;
  place-items: center;
  inline-size: var(--opus-control-height-sm);
  block-size: var(--opus-control-height-sm);
  min-inline-size: 0;
  padding: 0;
  border: 0;
  border-radius: var(--opus-radius-md);
  background: transparent;
}

[data-scope="carousel"][data-part="indicator"]:empty::before {
  content: "";
  inline-size: var(--opus-space-sm);
  block-size: var(--opus-space-sm);
  border-radius: 50%;
  background: var(--opus-color-border-hover);
}

@media (hover: hover) {
  [data-scope="carousel"][data-part="indicator"]:empty:hover:not(:--opus-feedback-suppressed) {
    background: var(--opus-color-surface-hover);
  }
}

[data-scope="carousel"][data-part="indicator"][data-state="active"]:empty::before {
  background: var(--opus-color-accent-line);
}

@media (forced-colors: active) {
  [data-scope="carousel"][data-part="indicator"]:empty::before {
    border: 1px solid CanvasText;
  }
}
</style>
