<script setup lang="ts">
import beePhoto from '~/assets/guide-thumbnails/bees.webp?inline'
import flowerPoster from '~/assets/guide-thumbnails/flower-poster.webp?inline'
import pinkPhoto from '~/assets/guide-thumbnails/pink-flower.webp?inline'
import purplePhoto from '~/assets/guide-thumbnails/purple-flowers.webp?inline'
import { fileListFiles } from '~/data/file-list-files'
import { bees, flowering, pinkFlower, purpleFlowers } from '~/data/lightbox-media'

defineProps<{ slug: string }>()

const thumbnailByFile: Partial<Record<string, string>> = { flowers: purplePhoto, bees: beePhoto }
const files = fileListFiles.map(file => ({ ...file, thumbnailURL: thumbnailByFile[file.id] ?? file.thumbnailURL }))
const media = [
  { ...pinkFlower, thumbnail: pinkPhoto },
  { ...flowering, thumbnail: flowerPoster },
  { ...bees, thumbnail: beePhoto },
  { ...purpleFlowers, thumbnail: purplePhoto },
]
</script>

<template>
  <UIFileList v-if="slug === 'file-list'" :items="files" />
  <UILightbox v-else :items="media" title="정원 관찰 기록" />
</template>
