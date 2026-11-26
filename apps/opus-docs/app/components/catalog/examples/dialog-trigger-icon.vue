<script setup lang="ts">
import { ClipboardList } from "@lucide/vue";

const activity = [
  { id: "approved", label: "12월 2일 14:20", value: "박민서 님이 월간 정산을 승인했습니다." },
  { id: "review", label: "12월 2일 11:05", value: "김지우 님이 보류 거래 2건을 검토했습니다." },
  { id: "created", label: "12월 1일 09:10", value: "11월 정산 보고서가 생성됐습니다." },
];
</script>

<template>
  <div class="example-surface--dialog example-surface__row">
    <div class="example-surface__context">
      <strong>11월 판매 정산</strong>
      <small>최근 활동은 12월 2일 정산 승인입니다.</small>
    </div>
    <UIDialog trigger-label="활동 기록 보기" :trigger-icon="ClipboardList" title="11월 판매 정산 활동 기록">
      <template #body><UIDescriptionList :items="activity" density="compact" /></template>
    </UIDialog>
  </div>
</template>

<style scoped src="../dialog-example.css" />
