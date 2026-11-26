<template>
  <div class="ruler-sheet">
    <span class="ruler-unit" aria-hidden="true">mm</span>
    <UIRuler class="ruler-x" :end="148" label="가로 눈금, 밀리미터" />
    <UIRuler class="ruler-y" :end="105" orientation="vertical" label="세로 눈금, 밀리미터" />
    <div class="ruler-paper">148 × 105 mm</div>
  </div>
</template>

<style scoped>
.ruler-sheet {
  --ui-ruler-size: 1.5rem;
  --ui-ruler-font-size: calc(var(--ui-font-size-caption) / 1.2);

  display: grid;
  grid-template: var(--ui-ruler-size) auto / var(--ui-ruler-size) minmax(0, 15rem);
  inline-size: min(100%, calc(15rem + var(--ui-ruler-size)));
}
.ruler-unit {
  display: grid;
  grid-area: 1 / 1;
  place-items: center;
  padding-inline-end: var(--ui-space-xs);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-ruler-font-size);
}
.ruler-x { grid-area: 1 / 2; }
.ruler-y { grid-area: 2 / 1; }
.ruler-paper {
  display: grid;
  grid-area: 2 / 2;
  aspect-ratio: 148 / 105;
  place-items: center;
  border: 1px solid var(--ui-color-divider);
  background: var(--ui-color-surface-muted);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}
</style>
