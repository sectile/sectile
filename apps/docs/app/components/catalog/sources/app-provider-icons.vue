<script setup lang="ts">
import { CloseIcon, CopyIcon, DownloadIcon } from '@sectile/opus'
import { CircleX, CloudDownload, Files } from '@lucide/vue'
import { computed } from 'vue'

const { replaced = false } = defineProps<{ replaced?: boolean }>()

const icons = computed(() => replaced ? { close: CircleX, copy: Files, download: CloudDownload } : undefined)
</script>

<template>
  <UIAppProvider :icons>
    <div class="file-actions">
      <UIIconButton :icon="CopyIcon" label="링크 복사" variant="outline" />
      <UIIconButton :icon="DownloadIcon" label="파일 내려받기" variant="outline" />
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
