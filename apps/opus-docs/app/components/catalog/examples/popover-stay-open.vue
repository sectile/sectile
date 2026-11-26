<script setup lang="ts">
import { ref } from "vue";

const memo = ref("결제 승인 오류가 재현되는지 확인");
const closeOnOutside = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="closeOnOutside" variant="outline" size="sm" label="바깥 클릭으로 닫기" />
    </template>
    <UIPopover side="bottom" align="center" :close-on-interact-outside="closeOnOutside">
      <UIPopoverTrigger as-child><UIButton variant="outline">작업 메모 열기</UIButton></UIPopoverTrigger>
      <UIPopoverPortal>
        <UIPopoverContent>
          <UIPopoverArrow />
          <UIPopoverTitle>작업 메모</UIPopoverTitle>
          <div class="ui-field-layout">
            <UIInput v-model="memo" multiline :rows="3" label="메모 내용" placeholder="예: 다음 회의에서 일정 확인" />
            <div class="example-actions example-actions--column-gap-md">
              <UIPopoverClose as-child><UIButton size="sm">완료</UIButton></UIPopoverClose>
            </div>
          </div>
        </UIPopoverContent>
      </UIPopoverPortal>
    </UIPopover>
  </PlaygroundExample>
</template>

<style scoped src="../example-actions.css" />
