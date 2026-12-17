<script setup lang="ts">
defineSlots<{ default?(): unknown }>()
</script>

<template>
  <div class="opus-form-actions"><slot /></div>
</template>
