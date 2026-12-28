<script setup lang="ts">
interface Photo {
  id: string
  kind: 'image'
  label: string
  description?: string
  alt: string
  src: string
  thumbnail?: string
}

const { items } = defineProps<{ items: readonly Photo[] }>()
</script>

<template>
  <UILightbox :items title="사진 복구 목록" class="lightbox-error-example" />
</template>

<style scoped>
.lightbox-error-example {
  max-inline-size: 32rem;
  margin-inline: auto;
}
</style>
