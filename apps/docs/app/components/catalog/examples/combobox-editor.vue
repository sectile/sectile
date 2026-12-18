<script setup lang="ts">
import { computed, ref } from 'vue'

const query = ref('')
const open = ref(false)
const environments = [
  { value: 'production', label: '운영' },
  { value: 'stage', label: '검증' },
  { value: 'development', label: '개발' },
]
const editorValue = computed({
  get: () => query.value,
  set(value: string) {
    query.value = value
    open.value = true
  },
})
</script>

<template>
  <UICombobox
    v-model:input-value="query"
    v-model:open="open"
    :options="environments"
    label="실행 환경"
    empty-label="일치하는 환경이 없습니다"
  >
    <template #editor="{ size }">
      <UITextField v-model="editorValue" :size="size" variant="soft" placeholder="이름으로 검색" />
    </template>
  </UICombobox>
</template>
