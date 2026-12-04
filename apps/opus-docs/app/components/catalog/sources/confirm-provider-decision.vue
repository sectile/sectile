<script lang="ts">
import type { ConfirmOptions } from "@connextable/ui";
import { Check, TriangleAlert } from "@lucide/vue";

type Decision = keyof typeof decisions;

export const decisions = {
  approve: {
    title: "정산 보고서를 승인할까요?",
    description: "검토를 완료하고 보고서를 승인 상태로 바꿉니다.",
    label: "승인", result: "승인됨", tone: "success", icon: Check,
  },
  return: {
    title: "정산 보고서를 반려할까요?",
    description: "수정이 필요하다는 뜻으로 보고서를 반려 상태로 바꿉니다.",
    label: "반려", result: "반려됨", tone: "warning", icon: TriangleAlert,
  },
} as const;
</script>

<script setup lang="ts">
import { ref } from "vue";

const selected = ref<Decision>("approve");

const result = defineModel<Decision>("result");

let confirming = false;

async function requestDecision(confirm: (options: ConfirmOptions) => Promise<boolean>, decision: Decision, event: MouseEvent) {
  if (confirming) return;
  confirming = true;
  selected.value = decision;
  const { title, description } = decisions[decision];
  const trigger = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
  try {
    if (await confirm({ title, description, trigger })) result.value = decision;
  } finally {
    confirming = false;
  }
}
</script>

<template>
  <UIConfirmProvider>
    <template #default="{ confirm }">
      <div class="example-actions" role="group" aria-label="정산 보고서 검토">
        <UIButton v-for="(decision, key) in decisions" :key="key" size="sm" variant="outline"
          @click="requestDecision(confirm, key, $event)"
        >{{ decision.label }}</UIButton>
      </div>
    </template>
    <template #dialog="{ open, request, accept, cancel }">
      <UIAlertDialog :open="open" :title="request.title" :description="request.description"
        :restore-focus-target="request.trigger" @update:open="!$event && cancel()">
        <template #footer-leading>
          <UIBadge :tone="decisions[selected].tone" :icon="decisions[selected].icon">{{ decisions[selected].label }}</UIBadge>
        </template>
        <template #actions>
          <UIButton size="sm" variant="outline" @click="cancel()">취소</UIButton>
          <UIButton size="sm" @click="accept()">{{ decisions[selected].label }} 확정</UIButton>
        </template>
      </UIAlertDialog>
    </template>
  </UIConfirmProvider>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}
</style>
