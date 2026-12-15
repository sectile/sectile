<script setup lang="ts">
import { OpenIcon } from './icons'
</script>

<template>
  <span class="opus-inset-icon" aria-hidden="true">
    <slot><OpenIcon class="opus-opening-chevron" /></slot>
  </span>
</template>
