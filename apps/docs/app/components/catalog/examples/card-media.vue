<template>
  <UICard as="article" :heading-level="4" title="분홍 작약 한 단" description="오늘 아침에 들어온 다섯 송이입니다.">
    <template #media>
      <UIImage class="flower" src="/lightbox/pink-flower.jpg" alt="활짝 핀 분홍 작약" />
    </template>
    <template #footer><strong>18,000원</strong></template>
  </UICard>
</template>

<style scoped>
.flower { aspect-ratio: 3 / 2; }
</style>
