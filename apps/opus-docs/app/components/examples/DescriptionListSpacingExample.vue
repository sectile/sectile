<script setup lang="ts">
withDefaults(defineProps<{
  valueAlign?: "start" | "end";
  compact?: boolean;
  spaced?: boolean;
  dividers?: boolean;
}>(), { valueAlign: "end", compact: true, dividers: true });

const amounts = [
  { id: "items", label: "상품 공급가액", value: "32,000원" },
  { id: "shipping", label: "배송비", value: "3,000원" },
  { id: "tax", label: "부가세", value: "3,500원" },
  { id: "total", label: "결제 예정 금액", value: "38,500원" },
];
</script>

<template>
  <UIDescriptionList :items="amounts" :density="compact ? 'compact' : 'comfortable'" label-width="content" align="baseline"
    :value-align :dividers
    :style="{ '--ui-description-item-gap': spaced ? 'var(--ui-space-sm)' : '0px' }" />
</template>
