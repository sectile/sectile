<script setup lang="ts">
import { CarouselScroller } from '@sectile/vue/carousel'
import { isMotionEnabled } from '../../styles/css-duration'

const behavior = (scroller: HTMLElement) => isMotionEnabled(scroller) ? 'smooth' as const : 'instant' as const
</script>

<template>
  <CarouselScroller :get-scroll-behavior="behavior"><slot /></CarouselScroller>
</template>

<style>
@property --opus-carousel-slide-width { syntax: "*"; inherits: false; }

/* The slides and what stands on them share one cell. What stands below them has the next one. */
[data-opus-carousel] {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  align-items: center;
  row-gap: var(--opus-space-sm);
  min-inline-size: 0;
}

:where([data-opus-carousel]) { inline-size: 100%; }
:where([data-opus-carousel][data-orientation="vertical"]) { block-size: 20rem; }

[data-scope="carousel"][data-part="scroller"] {
  position: relative;
  grid-area: 1 / 1;
  display: flex;
  gap: var(--opus-space-md);
  block-size: 100%;
  min-inline-size: 0;
  /* A container that fits its content would be as wide as all the slides together. */
  contain: inline-size;
  contain-intrinsic-inline-size: min(20rem, 100cqi);
  overflow: auto hidden;
  overscroll-behavior-inline: contain;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;

  &::-webkit-scrollbar { display: none; }

  &:focus-visible {
    outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
    outline-offset: calc(-1 * var(--opus-focus-ring-width));
  }

  &[data-orientation="vertical"] {
    flex-direction: column;
    overflow: hidden auto;
    scroll-snap-type: y mandatory;
  }
}

[data-opus-carousel][aria-disabled="true"] > [data-part="scroller"] { overflow: hidden; }

[data-scope="carousel"][data-part="slide"] {
  display: grid;
  flex: 0 0 min(100%, var(--opus-carousel-slide-width, 100%));
  box-sizing: border-box;
  min-inline-size: 0;
  min-block-size: 0;
  overflow-wrap: anywhere;
  scroll-snap-align: start;
  scroll-snap-stop: always;

  &[hidden] { display: none; }

  /* The markup of a server shows the current slide before the scripts come. */
  &[data-state="active"] { scroll-initial-target: nearest; }
}

/* A person passes several slides at once where several are shown. */
[data-opus-carousel="several"] > [data-part="scroller"] > [data-part="slide"] { scroll-snap-stop: normal; }

/* Slides that are nothing but a picture stand edge to edge in one frame, and the marks stand on them. */
[data-opus-carousel="single"]:has(> [data-part="scroller"] > [data-part="slide"] > :is(.opus-image, img, picture, video):only-child),
[data-opus-carousel="single"]:has(> [data-part="scroller"] > [data-part="slide"] > a:only-child > :is(.opus-image, img, picture, video):only-child) {
  --opus-carousel-mark: oklch(98.5% 0.002 265);
  --opus-carousel-mark-current: var(--opus-carousel-mark);
  --opus-carousel-mark-opacity: 0.6;
  --opus-carousel-mark-shadow: 0 0 0 0.5px oklch(20% 0.01 265 / 25%), 0 0 4px oklch(20% 0.01 265 / 50%);

  > [data-part="scroller"] {
    gap: 0;
    border-radius: var(--opus-radius-lg);

    > [data-part="slide"] .opus-image { border-radius: 0; }
  }

  > [data-part="pause"] {
    grid-area: 1 / 1;
    align-self: end;
    margin: var(--opus-space-sm);
  }

  &:not([data-orientation="vertical"]) > [data-part="indicator-group"]:has(> :empty) {
    grid-area: 1 / 1;
    align-self: end;
    align-items: center;
    min-block-size: var(--opus-control-height-md);
    margin-block-end: var(--opus-space-sm);
  }
}

.opus-carousel__text {
  display: grid;
  align-content: center;
  justify-items: center;
  gap: var(--opus-space-xs);
  min-block-size: 10rem;
  padding: var(--opus-space-lg) calc(var(--opus-control-height-md) + 2 * var(--opus-space-md));
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-surface-muted);
  text-align: center;

  > strong { font-weight: var(--opus-font-weight-semibold); }
}

/* The buttons stand on the slides. They show for a pointer over the carousel and for the focus, and a finger does without. */
[data-opus-carousel] > :is([data-part="previous"], [data-part="next"]) {
  z-index: 1;
  grid-area: 1 / 1;
  margin: var(--opus-space-sm);
  opacity: 0;
  pointer-events: none;
  box-shadow: var(--opus-shadow-raised);
  transition: var(--opus-transition-feedback), opacity var(--opus-motion-fast) var(--opus-ease-out);

  &:focus-visible {
    opacity: 1;
    pointer-events: auto;
  }
}

@media (hover: hover) {
  [data-opus-carousel] > :is([data-part="previous"], [data-part="next"]):not([aria-disabled="true"], :disabled) { pointer-events: auto; }
  [data-opus-carousel]:hover > :is([data-part="previous"], [data-part="next"]):not([aria-disabled="true"], :disabled) { opacity: 1; }
}

/* Where one slide fills the width and nothing marks it, only the buttons tell a finger that there are more. */
@media (hover: none) {
  [data-opus-carousel="single"]:not(:has(> [data-part="indicator-group"])) > :is([data-part="previous"], [data-part="next"]):not([aria-disabled="true"], :disabled) {
    opacity: 1;
    pointer-events: auto;
  }
}

[data-opus-carousel] > [data-part="previous"] { justify-self: start; }
[data-opus-carousel] > [data-part="next"] { justify-self: end; }

[data-opus-carousel][data-orientation="vertical"] {
  > :is([data-part="previous"], [data-part="next"]) {
    justify-self: center;

    [data-opus-directional] { rotate: 90deg; scale: none; }
  }

  > [data-part="previous"] { align-self: start; }
  > [data-part="next"] { align-self: end; }
}

/* Where a slide has text below its picture, the buttons stand at the middle of the picture and not of the slide. */
@supports (align-self: anchor-center) {
  [data-opus-carousel]:not([data-orientation="vertical"]) {
    position: relative;
    anchor-scope: --opus-carousel-picture;

    > [data-part="scroller"] > [data-part="slide"] > :first-child > .opus-image:first-child { anchor-name: --opus-carousel-picture; }

    > :is([data-part="previous"], [data-part="next"]) {
      position: absolute;
      grid-area: 1 / 1 / 2 / 2;
      position-anchor: --opus-carousel-picture;
      position-visibility: always;
      align-self: anchor-center;
    }
  }
}

[data-opus-carousel] > [data-part="pause"] {
  z-index: 1;
  grid-area: 2 / 1;
  justify-self: end;
}

[data-scope="carousel"][data-part="indicator-group"] {
  z-index: 1;
  grid-area: 2 / 1;
  display: flex;
  flex-wrap: wrap;
  justify-self: center;
  justify-content: center;

  &:not(:has(> :empty)) { gap: var(--opus-space-sm); }
}

/* An indicator that is a small picture of its slide. */
[data-scope="carousel"][data-part="indicator"]:has(> :is(.opus-image, img, picture):only-child) {
  inline-size: 3.5rem;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: var(--opus-radius-sm);
  background: none;
  opacity: 0.6;

  > .opus-image { border-radius: 0; }

  &:is([data-in-view], :focus-visible) { opacity: 1; }

  @media (hover: hover) {
    &:hover { opacity: 1; }
  }

  &:is([data-in-view], :focus-visible) {
    outline: var(--opus-focus-ring-width) solid var(--opus-color-text);
    outline-offset: calc(-1 * var(--opus-focus-ring-width));
  }

  &:focus-visible { outline-color: var(--opus-color-focus); }
}

/* A mark is small, and what can be pressed around it is not. */
[data-scope="carousel"][data-part="indicator"]:empty {
  display: grid;
  place-items: center;
  block-size: 1.5rem;
  min-block-size: 0;
  min-inline-size: 0;
  padding: 0 0.3125rem;
  border: 0;
  border-radius: var(--opus-radius-sm);
  background: transparent;

  &::before {
    content: "";
    inline-size: 0.375rem;
    block-size: 0.375rem;
    border-radius: 0.1875rem;
    background: var(--opus-carousel-mark, var(--opus-color-border-hover));
    box-shadow: var(--opus-carousel-mark-shadow, none);
    opacity: var(--opus-carousel-mark-opacity, 1);
  }

  &[data-in-view]::before {
    inline-size: 1.25rem;
    background: var(--opus-carousel-mark-current, var(--opus-color-accent-line));
    opacity: 1;
  }

  &:focus-visible {
    outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
    outline-offset: calc(-1 * var(--opus-focus-ring-width));
  }
}

/* How many are shown is known only once the page is there, so the marks of several slides are at once what they are. */
[data-opus-carousel="single"] [data-scope="carousel"][data-part="indicator"]:empty::before {
  transition: inline-size var(--opus-motion-standard) var(--opus-ease-out), opacity var(--opus-motion-standard) var(--opus-ease-out);
}

@media (hover: hover) {
  [data-scope="carousel"][data-part="indicator"]:empty:hover:not(:--opus-feedback-suppressed)::before {
    background: var(--opus-carousel-mark, var(--opus-color-text-muted));
    opacity: 1;
  }
}

[data-opus-carousel][data-orientation="vertical"] > [data-part="indicator-group"] {
  grid-area: 1 / 1;
  flex-direction: column;
  align-self: center;
  justify-self: end;
  margin-inline-end: var(--opus-space-xs);

  > [data-part="indicator"]:empty {
    inline-size: 1.5rem;
    block-size: auto;
    padding: 0.3125rem 0;

    &::before { inline-size: 0.375rem; }
    &[data-in-view]::before { block-size: 1.25rem; }
  }
}

@media (forced-colors: active) {
  [data-scope="carousel"][data-part="indicator"]:empty::before { border: 1px solid CanvasText; }
  [data-scope="carousel"][data-part="indicator"][data-in-view]:empty::before { background: CanvasText; }
}
</style>
