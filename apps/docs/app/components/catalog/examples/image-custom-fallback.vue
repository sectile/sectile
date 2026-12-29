<script setup lang="ts">
import { ImageOff } from '@lucide/vue'

const invalid = 'data:image/png;base64,AA=='
</script>

<template>
  <UIImage :src="invalid" alt="프로젝트 이미지" :width="288" :height="160">
    <template #fallback>
      <ImageOff aria-hidden="true" />
      프로젝트 이미지를 불러올 수 없습니다
    </template>
  </UIImage>
</template>
