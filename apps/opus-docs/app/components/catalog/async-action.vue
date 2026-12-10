<script setup lang="ts">
import type { AsyncActionState, AsyncWork } from "@connextable/ui";
import { ref } from "vue";
import AsyncActionDemo from "./sources/async-action.vue";

const status = ref<AsyncActionState<string>["status"]>("idle");
let rejectNext = true;
const createExport: AsyncWork<void, string> = async (_, { signal }) => {
  await new Promise<void>(resolve => setTimeout(resolve, 1200));
  signal.throwIfAborted();
  if (rejectNext) {
    rejectNext = false;
    throw new Error("내보내기 파일을 만들지 못했습니다.");
  }
  const rows = [["기록", "상태"], ["배포 확인", "완료"], ["안내 문서 검토", "대기"]];
  return rows.map(row => row.join(",")).join("\n");
};
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <AsyncActionDemo v-model:status="status" :create-export="createExport" />
    <template #footer>
      <output>
        {{ status === 'pending' ? '준비 중…' : status === 'failed' ? '준비에 실패했습니다. 다시 시도해 주세요.' : status === 'succeeded' ? 'CSV 준비 완료' : '내보내기 대기 중' }}
      </output>
    </template>
  </PlaygroundExample>
</template>
