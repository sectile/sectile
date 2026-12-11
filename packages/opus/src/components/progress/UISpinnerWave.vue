<template>
  <span class="opus-spinner-wave" aria-hidden="true">
    <span
      v-for="bar in 5"
      :key="bar"
      class="opus-spinner-wave__bar"
      :style="{ '--opus-spinner-bar': bar - 1 }"
    />
  </span>
</template>

<style scoped>
.opus-spinner-wave {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.opus-spinner-wave__bar {
  inline-size: 10%;
  block-size: 80%;
  border-radius: var(--opus-radius-sm);
  background: currentColor;
  opacity: 0.55;
  scale: 1 0.35;
  animation: opus-spinner-wave-pulse 900ms var(--opus-spinner-ease) infinite;
  animation-delay: calc((var(--opus-spinner-bar) - 4) * var(--opus-spinner-stagger));
}

@keyframes opus-spinner-wave-pulse {
  50% {
    opacity: 1;
    scale: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .opus-spinner-wave__bar {
    opacity: 0.72;
    animation: none;
  }

  .opus-spinner-wave__bar:nth-child(even) {
    scale: 1 0.65;
  }

  .opus-spinner-wave__bar:nth-child(3) {
    scale: 1;
  }
}
</style>
