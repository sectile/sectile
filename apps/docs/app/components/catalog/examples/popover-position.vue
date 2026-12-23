<template>
  <UIPopover side="bottom" align="end">
    <UIPopoverTrigger as-child><UIButton variant="outline">팝오버 열기</UIButton></UIPopoverTrigger>
    <UIPopoverPortal>
      <UIPopoverContent>
        <UIPopoverArrow />
        <UIPopoverTitle>끝에 정렬된 팝오버</UIPopoverTitle>
        <WireframePlaceholder block size="sm" />
      </UIPopoverContent>
    </UIPopoverPortal>
  </UIPopover>
</template>
