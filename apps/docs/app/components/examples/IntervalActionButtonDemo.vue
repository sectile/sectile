<script setup lang="ts">
import { RefreshCw } from '@lucide/vue'

const lastTrigger = defineModel<string>()
const pendingOrders = defineModel<number>('pendingOrders', { default: 7 })

function refresh(trigger: string) {
  pendingOrders.value += 1
  lastTrigger.value = trigger
}
</script>

<template>
  <UIIntervalActionButton :interval="6" :run="refresh" :icon="RefreshCw" variant="outline">
    주문 새로고침
  </UIIntervalActionButton>
</template>
