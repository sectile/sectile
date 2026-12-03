<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui"
import { ref } from "vue"

const open = ref(false)
const closedCount = ref(0)
const dialogHandlers = defineComponentHandlers("Dialog", {
  "onUpdate:open"(visible) {
    open.value = visible
  },
  "onComplete:close"() {
    closedCount.value++
  },
})
</script>

<template>
  <div class="ui-field">
    <UIDialog :open="open" v-bind="dialogHandlers" title="배포 기록">
      <template #trigger><UIButton size="sm">배포 기록 열기</UIButton></template>
      <template #body>최근 배포가 완료되었습니다.</template>
    </UIDialog>
    <output>닫기 완료 {{ closedCount }}회</output>
  </div>
</template>
