<script setup lang="ts">
import { ref } from 'vue'

const options = [
  { value: 'door', label: '집 앞으로 받기', description: '내일 저녁까지 문 앞에 둡니다.' },
  { value: 'store', label: '매장에서 찾기', description: '준비되면 문자로 알려 드립니다.' },
]
const delivery = ref<string | null>('door')
</script>

<template>
  <UIRadioGroup v-model="delivery" variant="card" :options="options" label="받는 방법" />
</template>
