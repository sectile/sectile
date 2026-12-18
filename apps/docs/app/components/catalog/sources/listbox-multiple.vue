<script setup lang="ts">
const channels = ['이메일', '문자', '푸시'].map(value => ({ value, label: value }))

const selected = defineModel<string | readonly string[]>('selected', { default: () => [] })
</script>

<template>
  <div>
    <UIListbox v-model="selected" :options="channels" selection-mode="multiple" label="알림 수단" />
  </div>
</template>
