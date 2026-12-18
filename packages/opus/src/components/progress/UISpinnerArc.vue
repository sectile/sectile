<template>
  <span class="opus-spinner-arc" aria-hidden="true" />
</template>

<style scoped>
@property --opus-spinner-arc-start {
  syntax: "<angle>";
  inherits: false;
  initial-value: 0deg;
}

@property --opus-spinner-arc-sweep {
  syntax: "<angle>";
  inherits: false;
  initial-value: 52deg;
}

.opus-spinner-arc {
  /* The still form, shown when `--opus-motion-standard` is 0s: the animations have no length and do not run. */
  --opus-spinner-arc-start: 35deg;
  --opus-spinner-arc-sweep: 112deg;

  border-radius: 50%;
  background: conic-gradient(
    from calc(-90deg + var(--opus-spinner-arc-start)),
    currentColor var(--opus-spinner-arc-sweep),
    transparent 0
  );
  mask: radial-gradient(farthest-side, transparent 80%, #000 89%);
  /* 1.1s and 1.8s at the default 220ms standard motion. */
  animation:
    opus-spinner-arc-spin calc(var(--opus-motion-standard) * 1100 / 220) linear infinite,
    opus-spinner-arc-trim calc(var(--opus-motion-standard) * 1800 / 220) var(--opus-spinner-ease) infinite;
}

@keyframes opus-spinner-arc-spin {
  to {
    transform: rotate(1turn);
  }
}

@keyframes opus-spinner-arc-trim {
  0% {
    --opus-spinner-arc-start: 0deg;
    --opus-spinner-arc-sweep: 52deg;
  }

  50% {
    --opus-spinner-arc-start: 82deg;
    --opus-spinner-arc-sweep: 278deg;
  }

  to {
    --opus-spinner-arc-start: 360deg;
    --opus-spinner-arc-sweep: 52deg;
  }
}

@media (forced-colors: active) {
  .opus-spinner-arc {
    forced-color-adjust: preserve-parent-color;
  }
}
</style>
