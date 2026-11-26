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
      <template #actions="{ close }"><UIButton @click="close()">확인</UIButton></template>
    </UIDialog>
  </div>
</template>

<style scoped src="./dialog-example.css" />
