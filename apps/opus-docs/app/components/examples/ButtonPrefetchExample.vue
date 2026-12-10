<script setup lang="ts">
import Example from "./ButtonPrefetchExampleDemo.vue";
import source from "./ButtonPrefetchExampleDemo.vue?example-code&raw";
</script>

<template>
  <PlaygroundExample id="button-prefetch" title="내부 링크 프리패치 제어하기" description="`prefetch-on`으로 화면에 들어올 때나 상호작용할 때 미리 가져오도록 정합니다. `no-prefetch`로 해당 링크의 프리패치를 끕니다. 옵션을 생략하면 앱의 Nuxt 설정을 따릅니다." inline :source="source">
    <Example />
  </PlaygroundExample>
</template>
