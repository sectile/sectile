<script setup lang="ts">
import { useToast } from "@connextable/ui";
import { useId } from "vue";

const { toast } = useToast();
const prefix = useId();
let sequence = 0;

function showSavedNotice() {
  toast({ id: `${prefix}-${++sequence}`, kind: "success", title: "변경사항 저장 완료" });
}
</script>

<template>
  <UIButton @click="showSavedNotice">알림 표시</UIButton>
</template>
