<script setup lang="ts">
import type { IntervalActionTrigger } from "@connextable/ui";

defineProps<{ paused?: boolean; disabled?: boolean }>();
const lastTrigger = defineModel<IntervalActionTrigger>();
const shipmentStatus = defineModel<string>("shipmentStatus", { default: "집화 대기" });
const shipmentStatuses = ["집화 대기", "집화 완료", "배송 중", "배송 완료"];

function lookup(trigger: IntervalActionTrigger) {
  const next = shipmentStatuses[shipmentStatuses.indexOf(shipmentStatus.value) + 1];
  if (next) shipmentStatus.value = next;
  lastTrigger.value = trigger;
}
</script>

<template>
  <UIIntervalActionButton
    v-slot="{ nextIn, cooldownIn }"
    label="배송 상태 조회"
    variant="outline"
    :interval="8"
    :cooldown="4"
    :run="lookup"
    :paused
    :disabled
  >
    <span class="shipment-action">
      <span>배송 상태 조회</span>
      <span aria-hidden="true" class="shipment-countdown">
        <span>{{ nextIn === null ? "자동 조회 중지" : `자동 조회 ${nextIn}초 후` }}</span>
        <span>{{ disabled ? "직접 조회 중지" : cooldownIn ? `직접 조회 ${cooldownIn}초 후` : "직접 조회 가능" }}</span>
      </span>
    </span>
  </UIIntervalActionButton>
</template>

<style scoped>
.shipment-action {
  display: grid;
  justify-items: start;
  gap: var(--ui-space-sm);
  padding-block: var(--ui-space-xs);
  text-align: start;
}

.shipment-countdown {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-xs) var(--ui-space-md);
  font-size: var(--ui-font-size-xs);
  font-variant-numeric: tabular-nums;
}
</style>
