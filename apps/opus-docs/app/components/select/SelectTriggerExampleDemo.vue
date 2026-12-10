<script setup lang="ts">
import { ref } from "vue";

const options = [
  { value: "recent", label: "최근 수정순" },
  { value: "name", label: "이름순" },
];

const order = ref<string | null>("recent");

const soft = defineModel<boolean>("soft", { default: false });
</script>

<template>
  <UISelect v-model="order" label="정렬 기준" :options="options" :variant="soft ? 'soft' : 'outline'" />
</template>
