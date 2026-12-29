<script setup lang="ts">
import { Flower2 } from '@lucide/vue'

const { photos } = defineProps<{ photos: readonly { src: string; alt: string }[] }>()
</script>

<template>
  <ul>
    <UIImageGroup>
      <li v-for="photo in photos" :key="photo.src">
        <UIImage :src="photo.src" :alt="photo.alt" ratio="4/3">
          <template #loading><Flower2 aria-hidden="true" /></template>
        </UIImage>
      </li>
    </UIImageGroup>
  </ul>
</template>

<style scoped>
ul {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--opus-space-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}

li { display: grid; }
</style>
