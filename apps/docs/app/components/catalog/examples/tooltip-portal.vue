<template>
  <div class="portal-boundary">
    <UITooltip side="top">
      <UITooltipTrigger>검색</UITooltipTrigger>
      <UITooltipPortal>
        <UITooltipContent>
          <UITooltipArrow />
          키보드 단축키 <UIKbd shortcut="Mod+K" />
        </UITooltipContent>
      </UITooltipPortal>
    </UITooltip>
  </div>
</template>

<style scoped>
.portal-boundary {
  contain: paint;
  padding: var(--opus-space-md);
  border: 1px dashed var(--opus-color-border);
  border-radius: var(--opus-radius-lg);
}
</style>
