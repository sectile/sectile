<script setup lang="ts">
import { ref } from "vue";

const enabled = ref(true);
</script>

<template>
  <UISwitch variant="outline" label="자동 저장" v-model="enabled" />
</template>
