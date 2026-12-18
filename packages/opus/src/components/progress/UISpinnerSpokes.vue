<template>
  <span class="opus-spinner-spokes" aria-hidden="true">
    <span
      v-for="segment in 8"
      :key="segment"
      class="opus-spinner-spokes__segment"
      :style="{ '--opus-spinner-segment': segment - 1 }"
    />
  </span>
</template>

<style scoped>
.opus-spinner-spokes {
  position: relative;
}

.opus-spinner-spokes__segment {
  position: absolute;
  inset: 0;
  rotate: calc(var(--opus-spinner-segment) * 45deg);
}

.opus-spinner-spokes__segment::before {
  position: absolute;
  top: 0;
  left: 50%;
  inline-size: 10%;
  block-size: 30%;
  border-radius: var(--opus-radius-sm);
  background: currentColor;
  content: "";
  translate: -50% 0;
  transform-origin: center bottom;

  /* The still form, shown when `--opus-motion-standard` is 0s: the pulse has no length and does not run. */
  opacity: 0.72;
  scale: 1 0.55;

  /* 960ms at the default 220ms standard motion. */
  animation: opus-spinner-spoke-pulse calc(var(--opus-motion-standard) * 960 / 220) var(--opus-spinner-ease) infinite;
  animation-delay: calc((var(--opus-spinner-segment) - 7) * var(--opus-spinner-stagger));
}

.opus-spinner-spokes__segment:nth-child(odd)::before {
  scale: 1 0.75;
}

.opus-spinner-spokes__segment:is(:nth-child(3), :nth-child(7))::before {
  scale: 1;
}

@keyframes opus-spinner-spoke-pulse {
  0%,
  100% {
    opacity: 0.55;
    scale: 1 0.45;
  }

  50% {
    opacity: 1;
    scale: 1;
  }
}
</style>
