<script setup lang="ts">
import { guidePreview } from "~/data/guide-previews";
import DocsGuideThumbnailContent from "./guide-index/DocsGuideThumbnailContent.vue";

const { slug } = defineProps<{ slug: string }>();
</script>

<template>
  <div class="docs-guide-thumbnail__body">
    <DocsGuideThumbnailContent :preview="guidePreview(slug)" />
  </div>
</template>

<style scoped>
.docs-guide-thumbnail__body { display: contents; }
.docs-guide-thumbnail__body > :deep(*) { max-inline-size: 100%; }
</style>
