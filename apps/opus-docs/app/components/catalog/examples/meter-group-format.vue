<script setup lang="ts">
import { UIMeterGroup } from "@connextable/ui";

const items = [
  { id: 'documents', label: '문서', value: '42' },
  { id: 'media', label: '미디어', value: '31' },
  { id: 'archives', label: '보관 파일', value: '7' },
] as const

</script>

<template>
  <UIMeterGroup :format-value="(value) => `${value} GB`" :format-total="(total, max) => `${total} / ${max} GB`" :items="items" max="100" label="저장 용량" />
</template>
