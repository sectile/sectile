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
  /* The still form, shown when `--opus-motion-standard` is 0s: the pulse has no length and does not run. */
  opacity: 0.72;
  scale: 1 0.35;

  /* 900ms at the default 220ms standard motion. */
  animation: opus-spinner-wave-pulse calc(var(--opus-motion-standard) * 900 / 220) var(--opus-spinner-ease) infinite;
  animation-delay: calc((var(--opus-spinner-bar) - 4) * var(--opus-spinner-stagger));
}

.opus-spinner-wave__bar:nth-child(even) {
  scale: 1 0.65;
}

.opus-spinner-wave__bar:nth-child(3) {
  scale: 1;
}

@keyframes opus-spinner-wave-pulse {
  0%,
  100% {
    opacity: 0.55;
    scale: 1 0.35;
  }

  50% {
    opacity: 1;
    scale: 1;
  }
}
</style>
