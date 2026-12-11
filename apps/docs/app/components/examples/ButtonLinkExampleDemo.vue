<template>
  <div class="example-actions">
    <UIButton to="/components/anchor" variant="outline">Anchor 문서 보기</UIButton>
    <UIButton :to="{ path: '/components/dialog', hash: '#basic-example' }" variant="outline">Dialog 예제로 이동</UIButton>
    <UIButton href="https://nuxt.com/docs" external target="_blank" rel="noopener" variant="outline">Nuxt 문서 새 탭에서 열기</UIButton>
    <UIButton href="/lightbox/bunny.ko.vtt" download="bunny.ko.vtt" variant="outline">자막 파일 다운로드</UIButton>
  </div>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--opus-space-sm);
}
</style>
