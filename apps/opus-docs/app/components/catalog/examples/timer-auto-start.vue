<script setup lang="ts">
import { UITimer, UITimerActionTrigger } from "@connextable/ui";
</script>

<template>
  <UITimer auto-start label="검토 타이머">
    <template #controls="{ running, valueMs }">
      <UITimerActionTrigger :action="running ? 'pause' : valueMs > 0 ? 'resume' : 'start'">{{ running ? "일시 정지" : "계속" }}</UITimerActionTrigger>
    </template>
  </UITimer>
</template>
