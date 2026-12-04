<script setup lang="ts">
import type { ToastProviderSlotProps } from "@connextable/ui";
import { CircleAlert, CircleCheck } from "@lucide/vue";
import { onBeforeUnmount, ref, shallowRef } from "vue";

type ReportRow = { channel: string; count: number };
type ToastInput = Parameters<ToastProviderSlotProps["toast"]>[0];
const { createReport } = defineProps<{
  createReport: (signal: AbortSignal) => Promise<readonly ReportRow[]>;
}>();

const reportID = "report-update";
const notices = shallowRef<readonly ToastInput[]>([]);
const running = ref(false);
const report = shallowRef<readonly ReportRow[] | null>(null);
let request: AbortController | undefined;

async function generate(toast: ToastProviderSlotProps["toast"], update: ToastProviderSlotProps["update"], retry = false) {
  if (running.value) return;
  const controller = new AbortController();
  request = controller;
  const loading = { title: "정산 보고서 생성 중", description: "11월 주문 내역을 모으고 있습니다.", kind: "loading", durationMs: null } as const;
  running.value = true;
  report.value = null;
  if (retry) update(reportID, loading);
  else toast({ id: reportID, ...loading });

  try {
    const rows = await createReport(controller.signal);
    if (controller.signal.aborted) return;
    report.value = rows;
    if (notices.value.some(({ id }) => id === reportID)) {
      const total = rows.reduce((sum, row) => sum + row.count, 0);
      update(reportID, { title: "정산 보고서 생성 완료", description: `11월 주문 ${total}건을 정리했습니다.`, kind: "success", durationMs: 5000 });
    }
  } catch {
    if (!controller.signal.aborted && notices.value.some(({ id }) => id === reportID)) {
      update(reportID, { title: "정산 보고서를 생성하지 못했습니다", description: "보고서 서버 응답이 지연됐습니다. 다시 시도할 수 있습니다.", kind: "error" });
    }
  } finally {
    running.value = false;
    request = undefined;
  }
}

onBeforeUnmount(() => request?.abort());
</script>

<template>
  <UIToastProvider v-model:toasts="notices" :hotkey="false" close-label="보고서 알림 닫기" v-slot="{ toasts, toast, update }">
    <div class="toast-job">
      <UIButton :disabled="running || notices.length > 0" @click="generate(toast, update)">보고서 생성</UIButton>
      <dl v-if="report" aria-label="11월 채널별 주문 건수" class="toast-job__report">
        <template v-for="row in report" :key="row.channel">
          <dt>{{ row.channel }}</dt><dd>{{ row.count }}건</dd>
        </template>
      </dl>
    </div>
    <UIToastViewport label="정산 보고서 알림">
      <UIToast v-for="item in toasts" :key="item.id" :value="item.id">
        <UISpinner v-if="item.kind === 'loading'" />
        <CircleAlert v-else-if="item.kind === 'error'" aria-hidden="true" class="toast-job__error" />
        <CircleCheck v-else aria-hidden="true" class="toast-job__success" />
        <div class="toast-job__body">
          <UIToastTitle />
          <UIToastDescription />
          <UIButton v-if="item.kind === 'error'" class="toast-job__retry" size="sm" variant="outline" @click="generate(toast, update, true)">다시 시도</UIButton>
        </div>
        <UIToastClose class="toast-job__close">닫기</UIToastClose>
      </UIToast>
    </UIToastViewport>
  </UIToastProvider>
</template>

<style scoped>
.toast-job { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-md); }
.toast-job__report { display: grid; grid-template-columns: auto auto; gap: var(--ui-space-2xs) var(--ui-space-sm); margin: 0; }
.toast-job__report dd { margin: 0; }
.toast-job__body { display: grid; justify-items: start; }
.toast-job__retry { margin-block-start: var(--ui-space-sm); }
.toast-job__close { align-self: start; }
.toast-job__error { color: var(--ui-color-danger); }
.toast-job__success { color: var(--ui-color-accent); }
</style>
