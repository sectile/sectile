<template>
  <div class="photos">
    <figure>
      <UIImage src="/lightbox/bees.jpg" alt="보랏빛 꽃 안쪽에 모인 벌" ratio="4/3" />
      <figcaption>프레임 채우기</figcaption>
    </figure>
    <figure>
      <UIImage src="/lightbox/bees.jpg" alt="보랏빛 꽃 안쪽에 모인 벌" ratio="4/3" fit="contain" />
      <figcaption>사진 전체 보이기</figcaption>
    </figure>
  </div>
</template>

<style scoped>
.photos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  gap: var(--opus-space-md);
  inline-size: min(100%, 32rem);
}

figure {
  display: grid;
  gap: var(--opus-space-xs);
  margin: 0;
}

figcaption { color: var(--opus-color-text-muted); }
</style>
