<script setup lang="ts">
import source from "./ButtonLinkExample.vue?example-code&raw";
</script>

<template>
  <PlaygroundExample
    id="button-link"
    title="이동과 다운로드에 버튼 사용하기"
    description="내부 이동은 to를 사용합니다. 특정 절로 이동하려면 라우트 객체에 hash를 지정합니다. 외부 사이트와 다운로드 파일의 주소는 href로 지정합니다."
    :source="source"
  >
    <div class="example-actions">
      <UIButton to="/components/anchor" variant="outline">Anchor 문서 보기</UIButton>
      <UIButton :to="{ path: '/components/dialog', hash: '#basic-example' }" variant="outline">Dialog 예제로 이동</UIButton>
      <UIButton href="https://nuxt.com/docs" external target="_blank" rel="noopener" variant="outline">Nuxt 문서 새 탭에서 열기</UIButton>
      <UIButton href="/lightbox/bunny.ko.vtt" download="bunny.ko.vtt" variant="outline">자막 파일 다운로드</UIButton>
    </div>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
