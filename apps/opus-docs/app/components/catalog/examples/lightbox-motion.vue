<script setup lang="ts">
import { ref } from "vue";
import { pinkFlower, purpleFlowers } from "~/data/lightbox-media";

const motion = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="motion" variant="outline" size="sm" label="확대와 이동 효과" />
    </template>
    <div class="lightbox-motion-example">
      <UILightbox :items="[pinkFlower, purpleFlowers]" label="전환 효과 비교" :motion="motion" loop />
    </div>
  </PlaygroundExample>
</template>

<style scoped>
.lightbox-motion-example {
  display: grid;
  justify-items: start;
  gap: var(--ui-space-md);
  inline-size: min(100%, 32rem);
  margin-inline: auto;
}

.lightbox-motion-example > :last-child {
  inline-size: 100%;
}
</style>
