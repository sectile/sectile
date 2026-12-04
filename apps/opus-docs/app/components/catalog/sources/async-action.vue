<script setup lang="ts">
import type { AsyncActionState, AsyncWork } from "@connextable/ui";
import { Check, Download } from "@lucide/vue";

const { createExport } = defineProps<{ createExport: AsyncWork<void, string> }>();
const status = defineModel<AsyncActionState<string>["status"]>("status", { default: "idle" });
</script>

<template>
  <UIAsyncAction :work="createExport" :transition="event => status = event.current" v-slot="{ run, cancel, state }">
    <div class="export-actions">
      <UIButton :icon="state.status === 'succeeded' ? Check : Download" :loading="state.status === 'pending'" @click="run(undefined)">
        {{ state.status === 'failed' ? "다시 시도" : "내보내기 준비" }}
      </UIButton>
      <UIButton :disabled="state.status !== 'pending'" variant="outline" @click="cancel()">준비 취소</UIButton>
    </div>
    <pre v-if="state.status === 'succeeded'" aria-label="검토 기록 CSV">{{ state.result }}</pre>
  </UIAsyncAction>
</template>

<style scoped>
.export-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-sm);
}
</style>
