<template>
  <div class="anchor-underline">
    <p>
      문장 속 링크는 색만으로 주변 글자와 구분되지 않으므로
      <UIAnchor href="/design-system#design-colors">색상 토큰</UIAnchor>처럼 밑줄을 유지합니다.
    </p>
    <UIAnchor href="/design-system#design-typography">타이포그래피 보기</UIAnchor>
    <UIAnchor href="/design-system#design-colors" underline="always">항상 밑줄 표시</UIAnchor>
  </div>
</template>

<style scoped>
.anchor-underline {
  display: grid;
  justify-items: start;
  gap: var(--opus-space-sm);
}

.anchor-underline p {
  margin: 0;
}
</style>
