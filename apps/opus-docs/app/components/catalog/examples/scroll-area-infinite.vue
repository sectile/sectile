<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { activityCount, activityPage, pageSize, type ActivityStatus } from "../sources/scroll-area-infinite.vue";

const auto = ref(true);
const failNext = ref(false);
const displayed = ref(pageSize);
const status = ref<ActivityStatus>("idle");

const hasMore = computed(() => displayed.value < activityCount);

async function readActivities(offset: number, signal: AbortSignal) {
  await new Promise<void>(resolve => {
    const timer = setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, 350);
    function abort() { clearTimeout(timer); resolve(); }
    signal.addEventListener("abort", abort, { once: true });
  });
  signal.throwIfAborted();
  if (failNext.value) {
    failNext.value = false;
    throw new Error("활동 내역을 불러오지 못했습니다.");
  }
  return activityPage(offset);
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="auto" variant="outline" size="sm" label="자동으로 더 불러오기" />
      <UIButton size="sm" variant="outline" :disabled="!hasMore || status === 'loading' || failNext" @click="failNext = true">
        다음 요청 실패시키기
      </UIButton>
    </template>
    <Example :auto :read-activities="readActivities" v-model:displayed="displayed" v-model:status="status" />
    <template #footer>
      <output>{{ status === 'loading' ? '불러오는 중' : status === 'failed' ? '불러오지 못했습니다.' : hasMore ? `${activityCount}건 중 ${displayed}건 표시 중` : `전체 ${displayed}건 표시됨` }}</output>
    </template>
  </PlaygroundExample>
</template>
