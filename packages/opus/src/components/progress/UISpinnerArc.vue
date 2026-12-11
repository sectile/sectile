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
  --opus-spinner-arc-start: 0deg;
  --opus-spinner-arc-sweep: 52deg;

  border-radius: 50%;
  background: conic-gradient(
    from calc(-90deg + var(--opus-spinner-arc-start)),
    currentColor var(--opus-spinner-arc-sweep),
    transparent 0
  );
  mask: radial-gradient(farthest-side, transparent 80%, #000 89%);
  animation:
    opus-spinner-arc-spin 1.1s linear infinite,
    opus-spinner-arc-trim 1.8s var(--opus-spinner-ease) infinite;
}

@keyframes opus-spinner-arc-spin {
  to {
    transform: rotate(1turn);
  }
}

@keyframes opus-spinner-arc-trim {
  50% {
    --opus-spinner-arc-start: 82deg;
    --opus-spinner-arc-sweep: 278deg;
  }

  to {
    --opus-spinner-arc-start: 360deg;
    --opus-spinner-arc-sweep: 52deg;
  }
}

@media (prefers-reduced-motion: reduce) {
  .opus-spinner-arc {
    --opus-spinner-arc-start: 35deg;
    --opus-spinner-arc-sweep: 112deg;

    animation: none;
  }
}

@media (forced-colors: active) {
  .opus-spinner-arc {
    forced-color-adjust: preserve-parent-color;
  }
}
</style>
