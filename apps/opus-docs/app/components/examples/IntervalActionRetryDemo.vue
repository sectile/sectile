<script setup lang="ts">
import { computed } from "vue";
import type { IntervalActionTrigger } from "@connextable/ui";

const recoveredBy = defineModel<IntervalActionTrigger>();
const error = defineModel<string>("error", { default: "" });
const paused = computed(() => !error.value || Boolean(recoveredBy.value));

async function connect(trigger: IntervalActionTrigger) {
  await new Promise(resolve => setTimeout(resolve, 1100));
  if (!error.value && !recoveredBy.value) throw new Error("서버에 연결할 수 없습니다.");
  error.value = "";
  recoveredBy.value = trigger;
}

function showError(reason: unknown) {
  error.value = reason instanceof Error ? reason.message : "연결을 확인해 주세요.";
}
</script>

<template>
  <UIIntervalActionButton v-slot="{ nextIn }" :interval="5" :run="connect" :paused :disabled="Boolean(recoveredBy)"
    label="서버 다시 연결" variant="solid" @error="showError">
    서버 다시 연결
    <span v-if="nextIn !== null" aria-hidden="true">{{ nextIn }}초 후 자동 재시도</span>
  </UIIntervalActionButton>
</template>
