<script setup lang="ts">
import { useOverlay } from "@connextable/ui";
import { shallowRef } from "vue";

const reports = {
  summary: ["정산 기간의 금액을 확인했습니다."],
  details: ["주문 42건을 확인했습니다.", "정산 보류 2건이 있습니다.", "승인 후 회계팀에 전달합니다."],
};
type Report = keyof typeof reports;
const release = shallowRef<(success: boolean) => void>();
const dialog = useOverlay({
  triggerInput: (): Report => "summary",
  load(input: Report, { signal }) {
    return new Promise<{ lines: string[] }>((resolve, reject) => {
      const settle = (success: boolean) => {
        signal.removeEventListener("abort", abort);
        if (release.value === settle) release.value = undefined;
        if (success) resolve({ lines: reports[input] });
        else reject(new Error("보고서를 불러오지 못했습니다."));
      };
      const abort = () => settle(false);
      signal.addEventListener("abort", abort, { once: true });
      release.value = settle;
    });
  },
});
const details = dialog.bind(() => "details");
const actions = { details };
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="example-actions">
      <UIDialog :controller="dialog" title="정산 보고서" trigger-label="요약 준비">
        <template #body="{ data }">
          <p v-for="line in data.lines" :key="line">{{ line }}</p>
        </template>
        <template #actions="{ close }">
          <UIButton @click="close()">확인</UIButton>
        </template>
      </UIDialog>
      <UIMenuButton :items="[{ id: 'details', parentID: null, label: '상세 보고서 준비' }]" :actions="actions" trigger-label="보고서 메뉴" />
      <UIButton variant="outline" @click="dialog.requestOpen('details')">상태 영역으로 준비</UIButton>
    </div>
    <template #footer>
      <div class="example-actions">
        <UIButton size="sm" variant="outline" :disabled="!release" @click="release?.(true)">응답 완료</UIButton>
        <UIButton size="sm" variant="outline" :disabled="!release" @click="release?.(false)">실패 응답</UIButton>
      </div>
    </template>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
