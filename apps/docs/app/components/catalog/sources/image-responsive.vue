<script setup lang="ts">
const shown = defineModel<string>('shown')

const candidates = [320, 640, 960].map(width => `/lightbox/pink-flower-${width}.jpg ${width}w`).join(', ')
</script>

<template>
  <UIImage src="/lightbox/pink-flower-960.jpg":srcset="candidates" sizes="(max-width: 48rem) 100vw, 32rem"
    alt="넓고 연분홍빛을 띠는 꽃잎 여러 장이 겹쳐 있는 모습" ratio="3/2" @load="({ src }) => shown = src" />
</template>
