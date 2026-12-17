<template>
  <UIProgress label="동기화 진행률" :value="62">
    <template #value="{ percentage }">사진 동기화 {{ percentage }}%</template>
  </UIProgress>
</template>
