<template>
  <UISheet side="top" trigger-label="상단 시트 열기" title="상단 시트">
    <template #body><WireframePlaceholder block size="lg" /></template>
    <template #actions="{ close }">
      <UIButton variant="outline" @click="close()">닫기</UIButton>
    </template>
  </UISheet>
</template>
