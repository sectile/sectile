<script setup lang="ts">
import {
  defineComponentHandlers,
  Button as UIButton,
  type ToastProviderSlotProps,
} from "@connextable/ui";
import { Archive } from "@lucide/vue";
import { nextTick, useTemplateRef, watch } from "vue";

const archived = defineModel<boolean>("archived", { default: false });
const duration = 10000;
const archiveButton = useTemplateRef<InstanceType<typeof UIButton>>("archiveButton");
let nextID = 0;
let dismissArchiveNotice: (() => void) | undefined;

function archive(toast: ToastProviderSlotProps["toast"], dismiss: ToastProviderSlotProps["dismiss"]) {
  archived.value = true;
  const id = `archive-${++nextID}`;
  toast({ id, title: "문서를 보관했습니다", description: "11월 정산 검토", durationMs: duration });
  dismissArchiveNotice = () => dismiss(id);
}

watch(archived, (isArchived) => {
  if (isArchived) return;
  dismissArchiveNotice?.();
  dismissArchiveNotice = undefined;
});

const undoArchiveHandlers = defineComponentHandlers("Button", {
  async onClick() {
    archived.value = false;
    await nextTick();
    archiveButton.value?.$el.focus();
  },
});
</script>

<template>
  <UIToastProvider :hotkey="false" :max-visible="1" close-label="보관 알림 닫기" v-slot="{ toasts, toast, dismiss }">
    <div class="toast-document">
      <div>
        <strong>11월 정산 검토</strong>
        <div class="toast-document__location" role="status">{{ archived ? "보관함" : "작업 목록" }}</div>
      </div>
      <UIButton :icon="Archive" v-if="!archived" ref="archiveButton" size="sm" variant="outline"
        @click="archive(toast, dismiss)"
      >
        보관하기
      </UIButton>
    </div>
    <UIToastViewport label="문서 보관 알림">
      <UIToast v-for="item in toasts" :key="item.id" :value="item.id">
        <div class="toast-action">
          <UIToastTitle />
          <UIToastDescription />
          <UIButton class="toast-action__undo" size="sm" variant="outline" v-bind="undoArchiveHandlers">실행 취소</UIButton>
        </div>
        <UIToastClose class="toast-action__close">닫기</UIToastClose>
      </UIToast>
    </UIToastViewport>
  </UIToastProvider>
</template>

<style scoped>
.toast-document {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--ui-space-sm);
  inline-size: min(100%, 25rem);
}

.toast-document__location {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.toast-action {
  display: grid;
  justify-items: start;
  gap: var(--ui-space-xs);
}

.toast-action__undo {
  margin-block-start: var(--ui-space-xs);
}

.toast-action__close { align-self: start; }
</style>
