<script setup lang="ts">
import { ref } from "vue";

const note = ref("보류 주문 2건의 환불 금액을 대조할 것");
const summary = [
  { id: "gross", label: "판매 금액", value: "₩2,800,000" },
  { id: "adjustments", label: "환불 및 수수료", value: "₩320,000" },
  { id: "net", label: "지급 예정액", value: "₩2,480,000" },
];
</script>

<template>
  <div class="example-surface--dialog">
    <div class="example-surface__row">
      <div class="example-surface__context">
        <strong>온라인 스토어 11월 정산</strong>
        <small>정산 금액 대조</small>
      </div>
      <UIDialog movable remember-position move-label="작업 메모 창 이동" title="11월 정산 작업 메모"
        trigger-label="작업 메모 열기" description="뒤에 있는 정산 금액을 참조해 다음 확인 사항을 기록합니다.">
        <template #body>
          <UIInput v-model="note" label="작업 메모" multiline :rows="3" />
        </template>
        <template #actions="{ close }"><UIButton @click="close()">닫기</UIButton></template>
      </UIDialog>
    </div>
    <div class="example-surface__row">
      <UIDescriptionList class="example-surface__details" :items="summary" density="compact" />
    </div>
  </div>
</template>

<style scoped src="../dialog-example.css" />
