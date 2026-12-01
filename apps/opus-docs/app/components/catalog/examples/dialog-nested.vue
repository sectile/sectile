<template>
  <UIDialog>
    <UIDialogTrigger as-child>
      <UIButton variant="outline">정산 보고서 열기</UIButton>
    </UIDialogTrigger>
    <UIDialogPortal>
      <UIDialogOverlay />
      <UIDialogContent class="report-dialog">
        <UIDialogTitle>11월 정산 보고서</UIDialogTitle>
        <UIDialogDescription>온라인 스토어의 판매 금액과 지급액입니다.</UIDialogDescription>
        <UIDescriptionList :items="[
          { id: 'sales', label: '판매 금액', value: '₩2,800,000' },
          { id: 'deductions', label: '환불 및 수수료', value: '−₩320,000' },
          { id: 'payout', label: '최종 지급액', value: '₩2,480,000' },
        ]" density="compact" />
        <template #actions>
          <UIDialog>
            <UIDialogTrigger as-child>
              <UIButton variant="outline">차감 내역 열기</UIButton>
            </UIDialogTrigger>
            <UIDialogPortal>
              <UIDialogOverlay />
              <UIDialogContent class="deductions-dialog">
                <UIDialogTitle>환불 및 수수료 내역</UIDialogTitle>
                <UIDialogDescription>이번 지급액에서 차감한 항목입니다.</UIDialogDescription>
                <UIDescriptionList :items="[
                  { id: 'refund', label: '부분 환불', value: '₩86,000' },
                  { id: 'fee', label: '결제 수수료', value: '₩234,000' },
                ]" density="compact" />
                <template #actions>
                  <UIDialog>
                    <UIDialogTrigger as-child>
                      <UIButton variant="outline">환불 영수증 열기</UIButton>
                    </UIDialogTrigger>
                    <UIDialogPortal>
                      <UIDialogOverlay />
                      <UIDialogContent class="receipt-dialog">
                        <UIDialogTitle>부분 환불 영수증</UIDialogTitle>
                        <UIDialogDescription>11월 24일에 환불한 주문 OR-1142입니다.</UIDialogDescription>
                        <UIDescriptionList :items="[
                          { id: 'amount', label: '환불액', value: '₩86,000' },
                          { id: 'method', label: '환불 수단', value: '신용카드' },
                        ]" density="compact" />
                      </UIDialogContent>
                    </UIDialogPortal>
                  </UIDialog>
                </template>
              </UIDialogContent>
            </UIDialogPortal>
          </UIDialog>
        </template>
      </UIDialogContent>
    </UIDialogPortal>
  </UIDialog>
</template>

<style scoped>
.report-dialog { inline-size: min(40rem, calc(100dvw - 2rem)); }
.deductions-dialog { inline-size: min(31rem, calc(100dvw - 3rem)); }
.receipt-dialog { inline-size: min(22rem, calc(100dvw - 4rem)); }
</style>
