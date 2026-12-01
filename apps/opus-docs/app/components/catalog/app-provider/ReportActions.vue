<script setup lang="ts">
import { defineComponentHandlers, Button, useConfirm, useToast } from "@connextable/ui";

const { confirm } = useConfirm();
const { toast } = useToast();
let nextNoticeID = 0;

const approveHandlers = defineComponentHandlers("Button", {
  async onClick() {
    if (!await confirm({ title: "정산 보고서를 승인할까요?", description: "보고서의 검토를 완료합니다." })) return;
    toast({ id: `approval-${++nextNoticeID}`, kind: "success", title: "정산 보고서를 승인했습니다." });
  },
});
</script>

<template>
  <Button v-bind="approveHandlers">정산 보고서 승인</Button>
</template>
