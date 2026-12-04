<script setup lang="ts">
import { onScopeDispose } from "vue";
import ButtonAsyncSource from "./ButtonAsyncSource.vue";
import source from "./ButtonAsyncSource.vue?example-code&raw";

let firstAttempt = true;
let timer: ReturnType<typeof setTimeout> | undefined;
onScopeDispose(() => clearTimeout(timer));

function saveDraft() {
  return new Promise<void>((resolve, reject) => {
    timer = setTimeout(() => {
      if (firstAttempt) {
        firstAttempt = false;
        reject(new Error("저장에 실패했습니다."));
        return;
      }
      resolve();
    }, 1500);
  });
}
</script>

<template>
  <PlaygroundExample
    id="button-async"
    title="비동기 요청과 재시도"
    description="예제에서는 첫 저장이 실패합니다. 입력한 제목을 유지한 채 다시 저장할 수 있습니다. 복사한 코드에는 `saveDraft`를 연결합니다."
    :source="source"
  >
    <ButtonAsyncSource :save-draft="saveDraft" />
  </PlaygroundExample>
</template>
