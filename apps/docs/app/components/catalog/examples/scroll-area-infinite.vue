<script setup lang="ts">
import { computed, ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example, { activityCount, activityPage, pageSize, type ActivityStatus } from '../sources/scroll-area-infinite.vue'

const auto = ref(true)
const displayed = ref(pageSize)
const status = ref<ActivityStatus>('idle')

const hasMore = computed(() => displayed.value < activityCount)

// The preview harness owns the latency and the failures; the example only reads its answer.
const harness = createInternalPreviewHarness<number, ReturnType<typeof activityPage>>(
  offset => activityPage(offset),
  { settings: { delayMs: 600 } },
)

const readActivities = (offset: number, signal: AbortSignal) => harness.read(offset, { signal })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="auto" variant="outline" size="sm" label="자동으로 더 불러오기" />
      <!-- An empty page would leave the list short of its known total, so the empty answer stays off. -->
      <InternalPreviewControls :harness :empty="false" />
    </template>
    <Example :auto :read-activities="readActivities" v-model:displayed="displayed" v-model:status="status" />
    <template #footer>
      <output>{{ status === 'loading' ? '불러오는 중' : status === 'failed' ? '불러오지 못했습니다. 다시 시도할 수 있습니다.' : hasMore ? `${activityCount}건 중 ${displayed}건 표시 중` : `전체 ${displayed}건 표시됨` }}</output>
    </template>
  </InternalExample>
</template>
