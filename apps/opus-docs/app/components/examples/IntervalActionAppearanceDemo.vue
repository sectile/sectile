<script setup lang="ts">
import { RotateCw } from "@lucide/vue";

withDefaults(defineProps<{
  iconOnly?: boolean;
  startAngle?: number;
  progressVariant?: "track" | "line";
  variant?: "solid" | "soft" | "outline" | "ghost";
}>(), { startAngle: 0, progressVariant: "track", variant: "soft" });

const available = defineModel<number>({ default: 24 });

function reload() {
  available.value = available.value > 19 ? available.value - 1 : 24;
}
</script>

<template>
  <div class="stock-check">
    <UIIntervalActionButton
      label="재고 다시 조회"
      :icon="RotateCw"
      :interval="12"
      :run="reload"
      :block="!iconOnly"
      :start-angle
      :progress-variant
      :variant
    >
      <template v-if="!iconOnly" #default>재고 다시 조회</template>
    </UIIntervalActionButton>
  </div>
</template>

<style scoped>
.stock-check {
  inline-size: min(100%, 26rem);
}
</style>
