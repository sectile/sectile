<script setup lang="ts">
import { useTemplateRef } from "vue";

const { section } = defineProps<{ section: "layouts" | "components" }>();
useGuideThumbnailFit(useTemplateRef<HTMLDivElement>("index"));
</script>

<template>
  <div ref="index">
    <DocsGuideIndexContent :section />
  </div>
</template>
