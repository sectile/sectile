<script setup lang="ts">
import { CreditCard, Truck } from "@lucide/vue";
import { ref } from "vue";

const steps = [
  { value: "delivery", label: "배송", icon: Truck },
  { value: "payment", label: "결제", icon: CreditCard },
];
const current = ref("delivery");
</script>

<template>
  <UIStepper v-model="current" :items="steps" label="주문 진행">
    <template #panel="{ item }">
      <strong>{{ item.label }}</strong>
      <WireframePlaceholder block size="lg" />
    </template>
  </UIStepper>
</template>
