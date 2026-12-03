<script setup lang="ts">
import { ref } from "vue";

const text = ref("Connextable UI");
</script>

<template>
  <UIInput v-model="text" label="워크스페이스 이름" readonly />
</template>
