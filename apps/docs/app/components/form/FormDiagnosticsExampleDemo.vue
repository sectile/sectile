<script setup lang="ts">
import type { FormCompositionDiagnostic } from '@sectile/opus'

const { connected = true } = defineProps<{ connected?: boolean }>()
const diagnostics = defineModel<readonly FormCompositionDiagnostic[]>('diagnostics', { default: () => [] })
</script>

<template>
  <UIForm @diagnostics-change="diagnostics = $event">
    <UIFormField name="title" label="제목">
      <UITextField v-if="connected" default-value="출시 일정" />
    </UIFormField>
  </UIForm>
</template>
