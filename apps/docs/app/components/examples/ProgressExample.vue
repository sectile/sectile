<script setup lang="ts">
import Example from './ProgressExampleDemo.vue'
import source from './ProgressExampleDemo.vue?example-code&raw'
</script>

<template>
  <InternalExample id="progress-example" title="진행값으로 막대 채우기" description="검사 한 단계 완료를 누르면 진행 막대가 25%씩 채워집니다. `value`가 `max`에서 차지하는 비율을 표시합니다." preview-inline-size="26rem" :source="source">
    <Example />
  </InternalExample>
</template>
