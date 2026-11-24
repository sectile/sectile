<script setup lang="ts">
import type { AsyncWork } from "@connextable/ui";
import { Check, Download } from "@lucide/vue";
import { ref } from "vue";

const failOnce = ref(true);

const createExport: AsyncWork<void, string> = async (_, { signal }) => {
  await new Promise(resolve => setTimeout(resolve, 1200));
  signal.throwIfAborted();
  if (failOnce.value) {
    failOnce.value = false;
    throw new Error("내보내기 파일을 만들지 못했습니다.");
  }
  return "검토-기록.csv";
};
</script>

<template>
  <UIAsyncAction :work="createExport" v-slot="{ run, cancel, state }">
    <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
      <div class="example-actions">
        <UIButton :icon="state.status === 'succeeded' ? Check : Download" :loading="state.status === 'pending'" @click="run(undefined)">
          내보내기 준비
        </UIButton>
        <UIButton :disabled="state.status !== 'pending'" variant="outline" @click="cancel()">준비 취소</UIButton>
      </div>
      <template #footer>
        <output>
          {{ state.status === 'pending' ? '준비 중…' : state.status === 'failed' ? '준비에 실패했습니다. 다시 시도해 주세요.' : state.status === 'succeeded' ? `${state.result} 준비 완료` : '내보내기 대기 중' }}
        </output>
      </template>
    </PlaygroundExample>
  </UIAsyncAction>
</template>

<style scoped src="./example-actions.css" />
