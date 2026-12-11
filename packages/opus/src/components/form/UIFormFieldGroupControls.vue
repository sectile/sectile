<script setup lang="ts">
import { provideFormControlOwner } from '@sectile/vue/form'

// The enclosing fieldset owns the controls' native form participation.
provideFormControlOwner()
</script>

<template>
  <div class="opus-field opus-field-layout opus-form-field-group__controls"><slot /></div>
</template>

<style scoped>
.opus-form-field-group__controls {
  gap: var(--opus-space-md);
}
</style>
