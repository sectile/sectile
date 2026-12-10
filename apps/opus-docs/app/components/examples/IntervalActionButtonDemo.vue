<script setup lang="ts">
import { RefreshCw } from "@lucide/vue";
import type { IntervalActionTrigger } from "@connextable/ui";

const lastTrigger = defineModel<IntervalActionTrigger>();
const pendingOrders = defineModel<number>("pendingOrders", { default: 7 });

function refresh(trigger: IntervalActionTrigger) {
  pendingOrders.value += 1;
  lastTrigger.value = trigger;
}
</script>

<template>
  <UIIntervalActionButton :interval="6" :run="refresh" :icon="RefreshCw" variant="outline">
    주문 새로고침
  </UIIntervalActionButton>
</template>
