<script setup lang="ts">
import type { LightboxItem } from "@connextable/ui";

const { items } = defineProps<{ items: readonly LightboxItem[] }>();
</script>

<template>
  <UILightbox :items label="사진 복구 목록" class="lightbox-error-example" />
</template>

<style scoped>
.lightbox-error-example {
  max-inline-size: 32rem;
  margin-inline: auto;
}
</style>
