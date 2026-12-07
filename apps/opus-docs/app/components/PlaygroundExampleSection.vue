<script setup lang="ts">
defineProps<{ id: string; title: string }>();
</script>

<template>
  <section class="playground-example-section" :aria-labelledby="id">
    <h2 :id="id" class="playground-example-section__heading" data-playground-heading tabindex="-1">{{ title }}</h2>
    <slot />
  </section>
</template>

<style scoped>
.playground-example-section {
  --playground-example-trailing-space: 0px;

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  row-gap: clamp(2rem, 4vw, 3rem);
  margin-block-end: clamp(3rem, 6vw, 5rem);
}

.playground-example-section > :deep(:is(p, .docs-guide-links)) {
  margin-block: 0;
}

.playground-example-section__heading {
  margin: 0;
  font-size: var(--playground-section-title-size);
  font-weight: var(--playground-section-title-weight);
  letter-spacing: var(--playground-section-title-tracking);
  line-height: 1.3;
}
</style>
