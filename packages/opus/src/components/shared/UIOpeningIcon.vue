<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
</script>

<template>
  <span class="opus-inset-icon" aria-hidden="true">
    <slot><ChevronDown class="opus-opening-chevron" /></slot>
  </span>
</template>
