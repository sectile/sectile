<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui"
import { ref } from "vue"

const emit = defineEmits<{ trace: [step: "open" | "request" | "close" | "complete" | "outside", detail: string] }>()
const open = ref(false)
const closedCount = ref(0)
const dialogHandlers = defineComponentHandlers("Dialog", {
  "onUpdate:open"(visible) {
    open.value = visible
    emit("trace", visible ? "open" : "close", visible ? "true / 열림" : "false / 닫힘")
  },
  "onRequest:close"({ reason }) {
    emit("trace", "request", `reason: ${reason}`)
  },
  "onInteract:outside"({ value }) {
    emit("trace", "outside", `value.originalEvent.type: ${value.originalEvent.type}`)
  },
  "onComplete:close"() {
    closedCount.value++
    emit("trace", "complete", `닫기 완료 ${closedCount.value}회`)
  },
})
</script>

<template>
  <UIDialog :open="open" v-bind="dialogHandlers" title="배포 기록">
    <template #trigger><UIButton size="sm">배포 기록 열기</UIButton></template>
    <template #body>최근 배포가 완료되었습니다.</template>
  </UIDialog>
</template>
