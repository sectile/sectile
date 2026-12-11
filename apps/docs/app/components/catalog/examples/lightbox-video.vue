<script setup lang="ts">
import { Play } from '@lucide/vue'
const bunnyExcerpt = {
  'id': 'bunny',
  'kind': 'video',
  'label': '빅 벅 버니 예고편',
  'description': '예고편 일부. © 2008 Blender Foundation (www.bigbuckbunny.org), CC BY 3.0.',
  'poster': '/lightbox/bunny-poster.jpg',
  'sources': [
    {
      'src': '/lightbox/bunny-excerpt.m3u8',
      'type': 'application/vnd.apple.mpegurl'
    },
    {
      'src': '/lightbox/bunny-excerpt.mp4',
      'type': 'video/mp4'
    }
  ],
  'downloadSrc': '/lightbox/bunny-excerpt.mp4',
  'tracks': [
    {
      'src': '/lightbox/bunny.ko.vtt',
      'srclang': 'ko',
      'label': '한국어'
    }
  ],
  'muted': true,
  'loop': true
} as const
</script>

<template>
  <UILightbox :items="[bunnyExcerpt]" label="예고편 검토">
    <template #default="{ openAt }">
      <div class="lightbox-video-example">
        <img :src="bunnyExcerpt.poster" alt="" loading="lazy" />
        <div>
          <strong>빅 벅 버니</strong>
          <p>16초 예고편</p>
          <UIButton :icon="Play" aria-haspopup="dialog" @click="openAt(0, $event)">
            예고편 열기
          </UIButton>
        </div>
      </div>
    </template>
  </UILightbox>
</template>

<style scoped>
.lightbox-video-example {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(8.5rem, 1fr);
  align-items: center;
  gap: var(--opus-space-md);
  inline-size: min(100%, 34rem);
  margin-inline: auto;
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-radius-lg);
  overflow: hidden;
}

.lightbox-video-example img {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  min-block-size: 9rem;
  object-fit: cover;
}

.lightbox-video-example > div {
  padding: var(--opus-space-md) var(--opus-space-md) var(--opus-space-md) 0;
}

.lightbox-video-example p {
  margin: 0 0 var(--opus-space-md);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}
</style>
