<script setup lang="ts">
import { UICheckboxGroup } from "@connextable/ui";
import { ref } from "vue";

const channels = ["메일", "문자", "앱"];

const selected = ref<readonly string[]>(['메일', '앱']);
</script>

<template>
  <UICheckboxGroup v-model="selected" :items="channels" label="받을 채널" clearable />
</template>
