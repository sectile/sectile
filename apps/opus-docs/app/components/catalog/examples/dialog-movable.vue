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
      </UIDialog>
    </div>
    <div class="example-surface__row">
      <UIDescriptionList class="example-surface__details" :items="summary" density="compact" />
    </div>
  </div>
</template>

<style scoped>
.example-surface--dialog {
  box-sizing: border-box;
  inline-size: min(100%, 32rem);
  min-inline-size: 0;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-control-radius);
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
}

.example-surface--dialog-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.example-surface__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  padding: var(--ui-space-md);
}

.example-surface__row + .example-surface__row {
  border-block-start: 1px solid var(--ui-color-divider);
}

.example-surface__context {
  flex: 1 1 11rem;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.example-surface__context :is(strong, small, output) {
  display: block;
}

.example-surface__context :is(small, output) {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.example-surface__context output {
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  font-weight: inherit;
}

.example-surface__details {
  inline-size: 100%;
  min-inline-size: 0;
}
</style>
