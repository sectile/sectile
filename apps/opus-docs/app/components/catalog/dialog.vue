<script setup lang="ts">
const details = [
  { id: "period", label: "정산 기간", value: "11월 1일–30일" },
  { id: "gross", label: "판매 금액", value: "₩2,800,000" },
  { id: "deduction", label: "환불 및 수수료", value: "−₩320,000" },
  { id: "amount", label: "지급 예정액", value: "₩2,480,000" },
  { id: "date", label: "지급 예정일", value: "12월 5일" },
];
</script>

<template>
  <div class="example-surface--dialog example-surface__row">
    <div class="example-surface__context">
      <strong>11월 판매 정산</strong>
      <small>12월 5일 지급 예정</small>
    </div>
    <UIDialog trigger-label="정산 요약 보기" title="11월 판매 정산"
      description="판매 금액에서 환불과 수수료를 빼고 지급합니다.">
      <template #body>
        <UIDescriptionList :items="details" density="compact">
          <template #value="{ item }"><strong v-if="item.id === 'amount'">{{ item.value }}</strong></template>
        </UIDescriptionList>
      </template>
    </UIDialog>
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
