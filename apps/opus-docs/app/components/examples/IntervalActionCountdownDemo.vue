<script setup lang="ts">
import type { IntervalActionTrigger } from "@connextable/ui";

withDefaults(defineProps<{ interval?: number; size?: "sm" | "md" | "lg" }>(), {
  interval: 15,
  size: "sm",
});

const lastChecked = defineModel<IntervalActionTrigger>();
const probes = defineModel<number>("probes", { default: 0 });

function checkConnection(trigger: IntervalActionTrigger) {
  probes.value += 1;
  lastChecked.value = trigger;
}
</script>

<template>
  <UIIntervalActionButton
    countdown-only
    label="연결 상태 다시 확인"
    variant="outline"
    :interval
    :size
    :run="checkConnection"
  />
</template>
