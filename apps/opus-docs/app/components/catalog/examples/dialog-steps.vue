<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { computed, nextTick, ref, useTemplateRef } from "vue";

const roles = [
  { value: "viewer", label: "열람자", description: "보고서를 읽을 수 있습니다." },
  { value: "reviewer", label: "검토자", description: "거래를 검토하고 의견을 남길 수 있습니다." },
];
const permissions = [
  { label: "정산 보고서 열람", detail: "월별 지급액과 정산 일정을 확인합니다.", reviewOnly: false },
  { label: "거래 내역 열람", detail: "주문별 수수료와 환불 금액을 확인합니다.", reviewOnly: false },
  { label: "검토 의견 작성", detail: "담당자에게 확인 요청과 검토 내용을 남깁니다.", reviewOnly: true },
  { label: "보류 거래 검토", detail: "증빙을 확인하고 검토 상태를 바꿉니다.", reviewOnly: true },
  { label: "검토 내역 내보내기", detail: "검토 기록을 CSV로 내려받습니다.", reviewOnly: true },
];
const open = ref(false);
const reviewing = ref(false);
const assigned = ref("viewer");
const draft = ref(assigned.value);
const title = useTemplateRef<{ $el: HTMLElement }>("title");
const currentRole = computed(() => roles.find(role => role.value === assigned.value)!);
const nextRole = computed(() => roles.find(role => role.value === draft.value)!);

const dialogHandlers = defineComponentHandlers("Dialog", {
  "onUpdate:open"(visible) {
    open.value = visible;
    if (!visible) return;
    draft.value = assigned.value;
    reviewing.value = false;
  },
});

async function changeStep(review: boolean) {
  reviewing.value = review;
  await nextTick();
  title.value?.$el.focus({ preventScroll: true });
}

const applyRoleHandlers = defineComponentHandlers("Button", {
  onClick() {
    assigned.value = draft.value;
    open.value = false;
  },
});
</script>

<template>
  <div class="example-surface--dialog example-surface__row">
    <div class="example-surface__context">
      <strong>정지우 님의 보고서 권한</strong>
      <output>현재 권한 {{ currentRole.label }}</output>
    </div>
    <UIDialog :open="open" v-bind="dialogHandlers">
      <UIDialogTrigger as-child><UIButton variant="outline">권한 변경</UIButton></UIDialogTrigger>
      <UIDialogPortal>
        <UIDialogOverlay />
        <UIDialogContent class="permission-dialog" :class="{ 'permission-dialog--review': reviewing }">
          <UIDialogTitle ref="title" tabindex="-1">{{ reviewing ? "권한 변경 확인" : "보고서 권한 변경" }}</UIDialogTitle>
          <UIDialogDescription>정지우 님의 11월 정산 보고서 접근 권한입니다.</UIDialogDescription>
          <section v-if="reviewing" class="permission-review" aria-label="권한 변경 범위">
            <div class="permission-review__summary">
              <div><small>현재 권한</small><strong>{{ currentRole.label }}</strong></div>
              <div><small>변경할 권한</small><strong>{{ nextRole.label }}</strong></div>
            </div>
            <table class="permission-review__table">
              <thead><tr><th scope="col">할 수 있는 작업</th><th scope="col">현재</th><th scope="col">변경 후</th></tr></thead>
              <tbody>
                <tr v-for="permission in permissions" :key="permission.label">
                  <th scope="row"><strong>{{ permission.label }}</strong><small>{{ permission.detail }}</small></th>
                  <td>{{ !permission.reviewOnly || assigned === 'reviewer' ? '허용' : '제한' }}</td>
                  <td>
                    <UIBadge v-if="permission.reviewOnly" :tone="draft === 'reviewer' ? 'accent' : 'warning'">
                      {{ draft === 'reviewer' ? '허용' : '제한' }}
                    </UIBadge>
                    <template v-else>허용</template>
                  </td>
                </tr>
              </tbody>
            </table>
          </section>
          <UIRadioGroup v-else v-model="draft" :options="roles" label="변경할 권한" />
          <template #footer-leading>{{ reviewing ? "2 / 2단계" : "1 / 2단계" }}</template>
          <template #actions>
            <template v-if="reviewing">
              <UIButton variant="outline" @click="changeStep(false)">이전</UIButton>
              <UIButton v-bind="applyRoleHandlers">권한 적용</UIButton>
            </template>
            <template v-else>
              <UIButton :disabled="draft === assigned" @click="changeStep(true)">변경 내용 확인</UIButton>
            </template>
          </template>
        </UIDialogContent>
      </UIDialogPortal>
    </UIDialog>
  </div>
</template>

<style scoped src="../dialog-example.css" />
<style scoped>
.permission-dialog { inline-size: min(24rem, calc(100dvw - 2rem)); }
.permission-dialog--review { inline-size: min(46rem, calc(100dvw - 2rem)); }

.permission-review {
  display: grid;
  gap: var(--ui-space-md);
}

.permission-review__summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--ui-space-sm);
}

.permission-review__summary > div {
  padding: var(--ui-space-sm) var(--ui-space-md);
  border-radius: var(--ui-control-radius);
  background: var(--ui-color-surface-muted);
}

.permission-review__summary > div:last-child { background: var(--ui-color-accent-soft); }
.permission-review__summary strong { display: block; font-size: var(--ui-font-size-lg); }
.permission-review small { display: block; color: var(--ui-color-text-muted); font-size: var(--ui-font-size-body-sm); }

.permission-review__table { inline-size: 100%; border-collapse: collapse; text-align: start; }
.permission-review__table :is(th, td) {
  padding: var(--ui-space-sm) var(--ui-space-xs);
  border-block-end: 1px solid var(--ui-color-divider);
}
.permission-review__table th { text-align: start; }
.permission-review__table :is(th, td):not(:first-child) { text-align: center; white-space: nowrap; }
.permission-review__table tbody th small { font-weight: normal; }
</style>
