<script setup lang="ts">
const { whenAnchorHidden = 'hide' } = defineProps<{ whenAnchorHidden?: 'keep' | 'hide' | 'close' }>()
</script>

<template>
  <div class="scroll-area" tabindex="0" role="region" aria-label="스크롤 영역">
    <div class="scroll-content">
      <UIPopover :when-anchor-hidden="whenAnchorHidden" trigger-label="팝오버 열기" title="기준 요소 옆 팝오버">
        <template #body><WireframePlaceholder block size="sm" /></template>
      </UIPopover>
    </div>
  </div>
</template>

<style scoped>
.scroll-area {
  overflow: auto;
  box-sizing: border-box;
  inline-size: 100%;
  block-size: 14rem;
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-control-radius);
}

.scroll-content {
  box-sizing: border-box;
  block-size: 36rem;
  padding-block-start: 5rem;
  text-align: center;
}
</style>
