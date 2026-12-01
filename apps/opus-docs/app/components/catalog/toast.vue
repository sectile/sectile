<script setup lang="ts">
import { defineComponentHandlers, useToast } from "@connextable/ui";
import { useId } from "vue";

const { toast } = useToast();
const prefix = useId();
let sequence = 0;

const showSavedNoticeHandlers = defineComponentHandlers("Button", {
  onClick() {
    toast({ id: `${prefix}-${++sequence}`, kind: "success", title: "변경사항 저장 완료" });
  },
});
</script>

<template>
  <UIButton v-bind="showSavedNoticeHandlers">알림 표시</UIButton>
</template>
