<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui"
import { maxValue, object, pipe, regex, string, transform } from "valibot"

const emit = defineEmits<{ trace: [step: "state" | "submit" | "invalid" | "reset", detail: string, summary?: string] }>()
const schema = object({
  quantity: pipe(
    string(),
    regex(/^[1-9]\d*$/, "1 이상의 정수를 입력하세요."),
    transform(Number),
    maxValue(99, "99 이하의 값을 입력하세요."),
  ),
})
const formHandlers = defineComponentHandlers("Form", {
  schema,
  "onChange:state"({ previous, current }) {
    const from = previous ? `${previous.validation.status} / ${previous.submission.status}` : "폼 초기화 전"
    const to = `${current.validation.status} / ${current.submission.status}`
    const step = current.validation.status === "invalid" ? "invalid" : "state"
    const summary = `${from} → ${to}`
    emit("trace", step, current.dirty ? `${summary} / 입력 변경됨` : summary, summary)
  },
  "onSubmit:form"({ value }) {
    emit("trace", "submit", `value.quantity: ${value.quantity} (${typeof value.quantity})`)
  },
  "onReset:form"() {
    emit("trace", "reset", "입력값과 검증 상태를 초기화함")
  },
})
</script>

<template>
  <UIForm v-bind="formHandlers">
    <UIFormField label="수량" name="quantity">
      <UIInput inputmode="numeric" placeholder="1–99" />
    </UIFormField>
    <div class="form-events__actions">
      <UIFormSubmit size="sm">제출</UIFormSubmit>
      <UIFormReset size="sm" variant="outline">초기화</UIFormReset>
    </div>
  </UIForm>
</template>

<style scoped>
.form-events__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-xs);
}
</style>
