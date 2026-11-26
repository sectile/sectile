<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ ready: boolean }>();
const mounted = computed(previous => previous || props.ready);
</script>

<template>
  <slot v-if="mounted" />
</template>
