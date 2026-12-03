<script setup lang="ts">
import { AsyncAction, Button, RadioGroup, useComponentEvent, type AsyncActionStatusTransitionContext } from "@connextable/ui"
import { computed, ref, useTemplateRef, watch, type Ref } from "vue"

const props = defineProps<{ failPreparation?: boolean }>()
const emit = defineEmits<{
  trace: [step: "start" | "succeeded" | "failed" | "canceled" | "target", detail: string]
  "trace-reset": []
}>()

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
defineExpose({ report })

watch(transition, event => {
  if (!event) return
  const status = `${event.previous} → ${event.current} (${event.reason})`
  if (event.current === "succeeded") emit("trace", event.reason, `${status} / ${event.detail.result}`)
  else if (event.current === "failed") emit("trace", event.reason, `${status} / ${String(event.detail.error)}`)
  else emit("trace", event.reason, status)
}, { flush: "sync" })

function selectTarget(value: string) {
  if (value === selected.value) return
  selected.value = value
  emit("trace-reset")
  emit("trace", "target", `${value} / 구독한 이벤트와 결과를 비움`)
}

async function prepareReport(title: string, { signal }: { signal: AbortSignal }) {
  const fail = props.failPreparation
  await new Promise(resolve => setTimeout(resolve, 1500))
  signal.throwIfAborted()
  if (fail) throw new Error("보고서 준비에 실패했습니다.")
  return `${title}.txt`
}
</script>

<template>
  <div class="ui-field action-events">
    <RadioGroup :model-value="selected" :options="options" label="구독할 작업" orientation="horizontal" @update:model-value="selectTarget" />
    <div class="ui-field">
      <AsyncAction v-slot="{ state, run, cancel }" ref="summary" :work="prepareReport">
        <div class="action-events__buttons">
          <Button size="sm" variant="outline" :loading="state.status === 'pending'" @click="run('요약 보고서')">요약 준비</Button>
          <Button size="sm" variant="ghost" :disabled="state.status !== 'pending'" @click="cancel()">요약 취소</Button>
        </div>
      </AsyncAction>
      <AsyncAction v-slot="{ state, run, cancel }" ref="detail" :work="prepareReport">
        <div class="action-events__buttons">
          <Button size="sm" variant="outline" :loading="state.status === 'pending'" @click="run('상세 보고서')">상세 준비</Button>
          <Button size="sm" variant="ghost" :disabled="state.status !== 'pending'" @click="cancel()">상세 취소</Button>
        </div>
      </AsyncAction>
    </div>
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
