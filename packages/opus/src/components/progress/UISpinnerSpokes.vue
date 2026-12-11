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
  opacity: 0.55;
  translate: -50% 0;
  scale: 1 0.45;
  transform-origin: center bottom;
  animation: opus-spinner-spoke-pulse 960ms var(--opus-spinner-ease) infinite;
  animation-delay: calc((var(--opus-spinner-segment) - 7) * var(--opus-spinner-stagger));
}

@keyframes opus-spinner-spoke-pulse {
  50% {
    opacity: 1;
    scale: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .opus-spinner-spokes__segment::before {
    opacity: 0.72;
    scale: 1 0.55;
    animation: none;
  }

  .opus-spinner-spokes__segment:nth-child(odd)::before {
    scale: 1 0.75;
  }

  .opus-spinner-spokes__segment:is(:nth-child(3), :nth-child(7))::before {
    scale: 1;
  }
}
</style>
