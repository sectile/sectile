<script setup lang="ts">
import { ref } from "vue";

const steps = [
  { value: "account", label: "계정" },
  { value: "delivery", label: "배송" },
  { value: "payment", label: "결제" },
  { value: "review", label: "확인" },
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
