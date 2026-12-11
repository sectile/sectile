<template>
  <UIPopover side="bottom" align="end">
    <UIPopoverTrigger as-child><UIButton variant="outline">팝오버 열기</UIButton></UIPopoverTrigger>
    <UIPopoverContent>
      <UIPopoverArrow />
      <UIPopoverTitle>끝에 정렬된 팝오버</UIPopoverTitle>
      <WireframePlaceholder block size="sm" />
    </UIPopoverContent>
  </UIPopover>
</template>
