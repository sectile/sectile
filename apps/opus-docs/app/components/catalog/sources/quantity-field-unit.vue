<script setup lang="ts">
import { ref } from "vue";
type Quantity = { value: string; unit: string };

const length = defineModel<Quantity | null>("length", { default: () => ({ value: "1.25", unit: "metre" }) });

const weight = defineModel<Quantity | null>("weight", { default: () => ({ value: "0.65", unit: "kilogram" }) });

const lengthUnit = ref("metre");
const weightUnit = ref("kilogram");
</script>

<template>
  <UIQuantityField v-model="length" v-model:display-unit="lengthUnit" unit="metre" unit-system="metric"
    :display-units="['millimetre', 'centimetre', 'metre']" label="포장 길이" />
  <UIQuantityField v-model="weight" v-model:display-unit="weightUnit" unit="kilogram" unit-system="metric"
    :display-units="['gram', 'kilogram']" label="배송 무게" />
</template>
