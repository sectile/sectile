<script setup lang="ts">
import { ref } from "vue"
import { pinkFlower, purpleFlowers } from "~/data/lightbox-media"

const viewTransition = ref(false)
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="viewTransition" variant="outline" size="sm" label="View Transition" />
    </template>
    <div class="lightbox-motion-example">
      <UILightbox :items="[pinkFlower, purpleFlowers]" label="사진 보기"
        :view-transition="viewTransition" />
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
