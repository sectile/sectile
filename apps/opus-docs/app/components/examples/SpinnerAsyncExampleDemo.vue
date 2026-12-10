<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { onScopeDispose, ref } from "vue";

const busy = ref(false);

const entries = [
  ["배포 일정 공유", "검토 요청 접수"],
  ["검토 요청 승인", "배포 일정 공유"],
] as const;

const revision = ref<0 | 1>(0);

const refreshed = defineModel<boolean>("refreshed", { default: false });

let timer: ReturnType<typeof setTimeout> | undefined;

const refreshHandlers = defineComponentHandlers("Button", {
  click() {
    busy.value = true;
    refreshed.value = false;
    timer = setTimeout(() => {
      revision.value = revision.value === 0 ? 1 : 0;
      busy.value = false;
      refreshed.value = true;
    }, 1200);
  },
});

onScopeDispose(() => clearTimeout(timer));
</script>

<template>
  <div class="example">
    <div class="actions">
      <UIButton :disabled="busy" v-bind="refreshHandlers">새로 고침</UIButton>
      <div v-if="busy" class="status" role="status">
        <UISpinner variant="arc" /> 목록을 불러오는 중
      </div>
    </div>
    <ul :aria-busy="busy" aria-label="활동 목록">
      <li v-for="entry in entries[revision]" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>

<style scoped>
.example { inline-size: min(100%, 24rem); }

.actions, .status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-sm);
}
</style>
