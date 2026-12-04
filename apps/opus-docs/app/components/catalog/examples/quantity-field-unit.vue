<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/quantity-field-unit.vue";

type Quantity = { value: string; unit: string };

const length = ref<Quantity | null>({ value: "1.25", unit: "metre" });

const weight = ref<Quantity | null>({ value: "0.65", unit: "kilogram" });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:length="length" v-model:weight="weight" />
    <template #footer>
      <output>포장 길이 기준값 <strong>{{ length ? `${length.value} m` : "없음" }}</strong></output>
      <output>배송 무게 기준값 <strong>{{ weight ? `${weight.value} kg` : "없음" }}</strong></output>
    </template>
  </PlaygroundExample>
</template>
