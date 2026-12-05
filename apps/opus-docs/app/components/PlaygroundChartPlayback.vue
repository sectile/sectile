<script setup lang="ts">
import { computed } from "vue";

const running = defineModel<boolean>("running", { required: true });
const rate = defineModel<number>("rate", { required: true });
const selectedRate = computed<string | null>({
  get: () => String(rate.value),
  set: value => { if (value !== null) rate.value = Number(value); },
});
const rates = [1, 1.5, 2, 2.5, 3, 3.5, 4].map(value => ({ value: String(value), label: `${value}배속` }));
</script>

<template>
  <UIButton size="sm" variant="outline" @click="running = !running">{{ running ? "일시정지" : "재생" }}</UIButton>
  <UISelect v-model="selectedRate" label="재생 속도" size="sm" variant="outline" :options="rates" />
</template>
