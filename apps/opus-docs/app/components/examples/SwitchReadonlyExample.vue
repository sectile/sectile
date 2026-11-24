<script setup lang="ts">
import { ref } from "vue";

const enabled = ref(true);
</script>

<template>
  <UISwitch variant="outline" label="제목 표시" v-model="enabled" readonly />
</template>
