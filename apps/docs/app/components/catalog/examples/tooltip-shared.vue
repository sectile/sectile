<script setup lang="ts">
import { CopyIcon, DownloadIcon } from '@sectile/opus'
import { Link } from '@lucide/vue'

const tools = [
  { label: '복사', icon: CopyIcon, help: '선택한 텍스트를 복사합니다.' },
  { label: '다운로드', icon: DownloadIcon, help: '현재 문서를 PDF로 내려받습니다.' },
  { label: '링크 공유', icon: Link, help: '공유할 수 있는 문서 링크를 클립보드에 복사합니다.' },
]
</script>

<template>
  <UISharedTooltip v-slot="{ trigger }">
    <div class="document-tools">
      <UIIconButton v-for="tool in tools" :key="tool.label" v-bind="trigger(tool.help)" :icon="tool.icon" :label="tool.label" variant="outline" />
    </div>
  </UISharedTooltip>
</template>

<style scoped>
.document-tools {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs);
}
</style>
