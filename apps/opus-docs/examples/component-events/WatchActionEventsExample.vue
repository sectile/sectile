<script setup lang="ts">
import { AsyncAction, Button, RadioGroup, useComponentEvent, type AsyncActionStatusTransitionContext } from "@connextable/ui"
import { computed, ref, useTemplateRef, type Ref } from "vue"

const options = [
  { value: "summary", label: "요약 보고서" },
  { value: "detail", label: "상세 보고서" },
]

const selected = ref("summary")
const summary = useTemplateRef("summary")
const detail = useTemplateRef("detail")
const target = computed(() => selected.value === "summary" ? summary.value : detail.value)
const transition: Readonly<Ref<AsyncActionStatusTransitionContext<string> | undefined>> = useComponentEvent(target, "change:status")
const report: Readonly<Ref<string | undefined>> = useComponentEvent(target, "change:status", {
  select: event => event.current === "succeeded" ? event.detail.result : undefined,
})

async function prepareReport(title: string) {
  await new Promise(resolve => setTimeout(resolve, 700))
  return `${title}.txt`
}
</script>

<template>
  <div class="ui-field action-events">
    <RadioGroup v-model="selected" :options="options" label="구독할 작업" orientation="horizontal" />
    <div class="action-events__buttons">
      <AsyncAction v-slot="{ state, run }" ref="summary" :work="prepareReport">
        <Button size="sm" variant="outline" :loading="state.status === 'pending'" @click="run('요약 보고서')">요약 준비</Button>
      </AsyncAction>
      <AsyncAction v-slot="{ state, run }" ref="detail" :work="prepareReport">
        <Button size="sm" variant="outline" :loading="state.status === 'pending'" @click="run('상세 보고서')">상세 준비</Button>
      </AsyncAction>
    </div>
    <output aria-label="구독한 작업의 전이">
      {{ transition ? `${transition.previous} → ${transition.current} (${transition.reason})` : "구독한 작업의 이벤트 대기 중" }}
    </output>
    <output aria-label="구독한 작업의 결과">{{ report ?? "준비된 보고서 없음" }}</output>
  </div>
</template>

<style scoped>
.action-events { inline-size: min(100%, 26rem); }

.action-events__buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-xs);
}
</style>
