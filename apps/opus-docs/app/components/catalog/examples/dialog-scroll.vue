<script setup lang="ts">
const checks = [
  { title: "정산 대상 주문", items: [
    "11월 중 결제가 완료된 주문 148건을 집계했습니다.",
    "결제 전에 취소된 주문을 집계에서 제외했습니다.",
    "월말에 승인된 결제가 다음 달로 넘어가지 않았는지 확인했습니다.",
    "판매 채널별 주문 수를 원장과 대조했습니다.",
  ] },
  { title: "환불과 수수료", items: [
    "부분 환불 금액을 주문별 환불 내역과 대조했습니다.",
    "지난달 판매분에 대한 이번 달 환불을 구분했습니다.",
    "카드와 간편결제에 각각 계약 수수료율을 적용했습니다.",
    "차감액 합계 ₩320,000을 확인했습니다.",
  ] },
  { title: "보류 거래", items: [
    "증빙 확인이 필요한 거래 2건을 보류 목록에 남겼습니다.",
    "각 보류 거래에 확인 담당자와 기한을 지정했습니다.",
    "보류 거래의 금액이 이번 지급액에 포함되지 않았는지 확인했습니다.",
    "다음 정산에서 다시 확인할 내용으로 메모를 남겼습니다.",
  ] },
  { title: "지급 전 확인", items: [
    "최종 지급 예정액 ₩2,480,000을 확인했습니다.",
    "지급 계좌 끝자리 3812를 등록 정보와 대조했습니다.",
    "12월 5일 지급 일정을 회계팀과 공유했습니다.",
    "월간 지급 확인서를 회계팀 검토 목록에 등록했습니다.",
  ] },
];
const total = checks.reduce((count, group) => count + group.items.length, 0);
</script>

<template>
  <div class="example-surface--dialog example-surface__row">
    <div class="example-surface__context">
      <strong>온라인 스토어 11월 정산 마감</strong>
      <small>{{ total }}개 점검 완료</small>
    </div>
    <UIDialog>
      <UIDialogTrigger>마감 점검 내역 보기</UIDialogTrigger>
      <UIDialogPortal>
        <UIDialogOverlay />
        <UIDialogContent class="settlement-check-dialog">
          <UIDialogTitle>11월 정산 마감 점검</UIDialogTitle>
          <UIDialogDescription>주문 집계부터 지급 확인까지 완료한 항목입니다.</UIDialogDescription>
          <div class="settlement-check-groups" tabindex="0" aria-label="마감 점검 목록" role="region">
            <section v-for="group in checks" :key="group.title">
              <h3>{{ group.title }}</h3>
              <ul><li v-for="item in group.items" :key="item">{{ item }}</li></ul>
            </section>
          </div>
          <template #footer-leading>{{ total }}개 점검 완료</template>
          <template #actions><UIDialogClose as-child><UIButton>확인</UIButton></UIDialogClose></template>
        </UIDialogContent>
      </UIDialogPortal>
    </UIDialog>
  </div>
</template>

<style scoped src="../dialog-example.css" />
<style scoped>
.settlement-check-dialog { max-block-size: min(32rem, calc(100dvh - 2rem)); }
.settlement-check-groups { display: grid; gap: var(--ui-space-md); }
.settlement-check-groups h3 { margin: 0; font-size: var(--ui-font-size-body); }
.settlement-check-groups ul { margin: 0; padding-inline-start: var(--ui-space-lg); }
.settlement-check-groups li { padding-block: var(--ui-space-xs); }
</style>
