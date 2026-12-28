<script setup lang="ts">
defineProps<{ id: string; title: string }>()
</script>

<template>
  <section class="internal-example-section" :aria-labelledby="id">
    <h2 :id="id" class="internal-example-section__heading" data-internal-heading tabindex="-1">{{ title }}</h2>
    <slot />
  </section>
</template>

<style scoped>
.internal-example-section {
  /* The heading is nearer to its first example than two examples are to each other. */
  --internal-example-trailing-space: 1.5rem;

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  row-gap: 1.5rem;
  margin-block-end: clamp(2.5rem, 4vw, 3.5rem);
}

.internal-example-section > :deep(:is(p, .internal-guide-links)) {
  margin-block: 0;
}

.internal-example-section__heading {
  margin: 0;
  font-size: var(--internal-section-title-size);
  font-weight: var(--internal-section-title-weight);
  letter-spacing: var(--internal-section-title-tracking);
  line-height: 1.3;
}
</style>
