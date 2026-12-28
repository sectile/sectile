<script setup lang="ts">
const { connected = true } = defineProps<{ connected?: boolean }>()
const diagnostics = defineModel<readonly { fieldID: string; code: string; message: string }[]>('diagnostics', { default: () => [] })
</script>

<template>
  <UIForm @diagnostics-change="diagnostics = $event">
    <UIFormField name="title" label="제목">
      <UITextField v-if="connected" default-value="출시 일정" />
    </UIFormField>
  </UIForm>
</template>
