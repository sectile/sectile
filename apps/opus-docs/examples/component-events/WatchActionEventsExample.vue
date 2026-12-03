<script setup lang="ts">
import { AsyncAction, Button, RadioGroup, useComponentEvent } from "@connextable/ui"
import { computed, ref, shallowRef, watch } from "vue"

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
const { latest, bindings } = useComponentEvent("AsyncAction", "change:status", {
  props: { work: prepareReport },
})
const unobserved = { work: prepareReport }
const beforeSelection = shallowRef(latest.value)
const report = computed(() => {
  const event = latest.value
  if (event !== beforeSelection.value && event?.current === "succeeded") return event.detail.result
})
defineExpose({ report })

watch(latest, event => {
  if (!event) return
  const status = `${event.previous} → ${event.current} (${event.reason})`
  if (event.current === "succeeded") emit("trace", event.reason, `${status} / ${event.detail.result}`)
  else if (event.current === "failed") emit("trace", event.reason, `${status} / ${String(event.detail.error)}`)
  else emit("trace", event.reason, status)
}, { flush: "sync" })

function selectTarget(value: string) {
  if (value === selected.value) return
  beforeSelection.value = latest.value
  selected.value = value
  emit("trace-reset")
  emit("trace", "target", `${value} / 이벤트 기록과 결과 표시를 비움`)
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
      <AsyncAction v-slot="{ state, run, cancel }" v-bind="selected === 'summary' ? bindings : unobserved">
        <div class="action-events__buttons">
          <Button size="sm" variant="outline" :loading="state.status === 'pending'" @click="run('요약 보고서')">요약 준비</Button>
          <Button size="sm" variant="ghost" :disabled="state.status !== 'pending'" @click="cancel()">요약 취소</Button>
        </div>
      </AsyncAction>
      <AsyncAction v-slot="{ state, run, cancel }" v-bind="selected === 'detail' ? bindings : unobserved">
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
