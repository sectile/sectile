<template>
  <UIPopover side="bottom" align="center">
    <UIPopoverTrigger as-child><UIButton variant="outline">팝오버 열기</UIButton></UIPopoverTrigger>
    <UIPopoverAnchor>기준 요소</UIPopoverAnchor>
    <UIPopoverPortal>
      <UIPopoverContent>
        <UIPopoverArrow />
        <UIPopoverTitle>앵커에 연결된 팝오버</UIPopoverTitle>
        <WireframePlaceholder block size="sm" />
        <template #actions>
          <UIPopoverClose as-child><UIButton size="sm" variant="outline">닫기</UIButton></UIPopoverClose>
        </template>
      </UIPopoverContent>
    </UIPopoverPortal>
  </UIPopover>
</template>
