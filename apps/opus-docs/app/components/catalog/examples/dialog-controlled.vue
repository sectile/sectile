<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref, shallowRef } from "vue";

const open = ref(false);
const trigger = shallowRef<HTMLElement | null>(null);
const openHandlers = defineComponentHandlers("Button", {
  click(event) {
    trigger.value = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    open.value = true;
  },
});
</script>

<template>
  <div class="dialog-triggers">
    <UIButton variant="outline" aria-haspopup="dialog" v-bind="openHandlers">첫 번째 버튼으로 열기</UIButton>
    <UIButton variant="outline" aria-haspopup="dialog" v-bind="openHandlers">두 번째 버튼으로 열기</UIButton>
  </div>
  <UIDialog v-model:open="open" :restore-focus-target="trigger">
    <UIDialogPortal>
      <UIDialogOverlay />
      <UIDialogContent>
        <UIDialogTitle>외부에서 연 대화상자</UIDialogTitle>
        <WireframePlaceholder block size="lg" />
      </UIDialogContent>
    </UIDialogPortal>
  </UIDialog>
</template>

<style scoped>
.dialog-triggers {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-sm);
}

</style>
