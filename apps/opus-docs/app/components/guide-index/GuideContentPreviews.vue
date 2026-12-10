<script setup lang="ts">
import ToolbarExample from "../catalog/sources/toolbar.vue";
import DescriptionListExample from "../examples/DescriptionListExample.vue";

defineProps<{ slug: string }>();
</script>

<template>
  <div v-if="slug === 'toolbar'" class="guide-toolbar-preview"><ToolbarExample /></div>
  <div v-else class="guide-description-preview"><DescriptionListExample value-align="end" /></div>
</template>

<style scoped>
.guide-toolbar-preview {
  inline-size: fit-content;
  max-inline-size: min(100%, 29rem);
}

.guide-description-preview { inline-size: min(100%, 21rem); }
</style>
