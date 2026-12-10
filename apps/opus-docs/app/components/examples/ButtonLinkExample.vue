<script setup lang="ts">
import Example from "./ButtonLinkExampleDemo.vue";
import source from "./ButtonLinkExampleDemo.vue?example-code&raw";
</script>

<template>
  <PlaygroundExample id="button-link" title="이동과 다운로드에 버튼 사용하기" description="내부 이동은 to를 사용합니다. 특정 절로 이동하려면 라우트 객체에 hash를 지정합니다. 외부 사이트와 다운로드 파일의 주소는 href로 지정합니다." :source="source">
    <Example />
  </PlaygroundExample>
</template>
