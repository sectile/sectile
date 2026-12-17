<script lang="ts">
import { defineIcon } from '@sectile/opus'
import { Share2 } from '@lucide/vue'

declare module '@sectile/opus' {
  interface IconNames {
    share: true
  }
}

// Declare the app's own icons by name too, and icons can swap them together.
const ShareIcon = defineIcon('share', Share2)
</script>

<script setup lang="ts">
import { CloseIcon, CopyIcon, DownloadIcon } from '@sectile/opus'
import { CircleX, CloudDownload, Files, Share } from '@lucide/vue'
import { computed } from 'vue'

const { replaced = false } = defineProps<{ replaced?: boolean }>()

const icons = computed(() => replaced
  ? { close: CircleX, copy: Files, download: CloudDownload, share: Share }
  : undefined)
</script>

<template>
  <UIAppProvider :icons>
    <div class="file-actions">
      <UIIconButton :icon="CopyIcon" label="링크 복사" variant="outline" />
      <UIIconButton :icon="DownloadIcon" label="파일 내려받기" variant="outline" />
      <UIIconButton :icon="ShareIcon" label="공유하기" variant="outline" />
      <UIIconButton :icon="CloseIcon" label="미리보기 닫기" variant="outline" />
    </div>
  </UIAppProvider>
</template>

<style scoped>
.file-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-sm);
}
</style>
