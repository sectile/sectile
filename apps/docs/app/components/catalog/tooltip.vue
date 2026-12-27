<template>
  <UITooltip side="top">
    <UITooltipTrigger as-child><UIButton variant="outline">검색</UIButton></UITooltipTrigger>
    <UITooltipPortal>
      <UITooltipContent>
        <UITooltipArrow />
        키보드 단축키 <UIKbd shortcut="Mod+K" />
      </UITooltipContent>
    </UITooltipPortal>
  </UITooltip>
</template>
