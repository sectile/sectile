<script setup lang="ts">
import { ref } from "vue";
import Example from "./FormSubmitExampleDemo.vue";
import source from "./FormSubmitExampleDemo.vue?example-code&raw";

const submitted = ref("");
</script>

<template>
  <PlaygroundExample id="form-submit" title="타입이 지정된 값 제출하기" description="필드의 name을 스키마 키와 맞춥니다. defineFormHandlers가 반환한 schema를 Form에 연결하면, 검증과 변환을 마친 값을 submit의 value에서 받습니다." :source="source">
    <Example v-model:submitted="submitted" />
    <template #footer><output>{{ submitted ? `${submitted} 제출 완료` : "제출 전" }}</output></template>
  </PlaygroundExample>
</template>
