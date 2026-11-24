<script setup lang="ts">
import { UIRuler } from "@connextable/ui";
</script>

<template>
  <div class="ruler-sheet">
    <UIRuler class="ruler-x" :end="148" label="가로 눈금, 밀리미터" />
    <UIRuler class="ruler-y" :end="105" orientation="vertical" label="세로 눈금, 밀리미터" />
    <div class="ruler-paper">148 × 105 mm</div>
  </div>
</template>

<style scoped>
.ruler-sheet { display: grid; grid-template: 1.5rem auto / 2rem minmax(0, 15rem); inline-size: min(100%, 17rem); }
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
