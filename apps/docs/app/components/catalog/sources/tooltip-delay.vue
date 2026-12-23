<script setup lang="ts">
import { CopyIcon, createTooltipGroup, DownloadIcon } from '@sectile/opus'
import { Link } from '@lucide/vue'

const group = createTooltipGroup({ skipDelay: 300 })

const tools = [
  { label: '복사', icon: CopyIcon, description: '선택한 텍스트를 복사합니다.' },
  { label: '다운로드', icon: DownloadIcon, description: '문서를 PDF로 저장합니다.' },
  { label: '링크', icon: Link, description: '이 문서를 열 수 있는 링크입니다.' },
]

const { grouped = true } = defineProps<{ grouped?: boolean }>()
</script>

<template>
  <div class="tool-row">
    <UITooltip v-for="tool in tools" :key="tool.label" :group="grouped ? group : undefined" :open-delay="650" side="top">
      <UITooltipTrigger as-child>
        <UIIconButton variant="outline" :icon="tool.icon" :label="tool.label" />
      </UITooltipTrigger>
      <UITooltipPortal>
        <UITooltipContent>{{ tool.description }}</UITooltipContent>
      </UITooltipPortal>
    </UITooltip>
  </div>
</template>

<style scoped>
.tool-row {
  display: flex;
  gap: var(--opus-space-xs);
}
</style>
