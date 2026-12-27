<script setup lang="ts">
import { CircleCheck } from '@lucide/vue'
import { ref } from 'vue'

const options = ['최근 수정', '이름', '생성일'].map(value => ({ value, label: value }))

const selected = ref<string | null>('최근 수정')
</script>

<template>
  <UIListbox v-model="selected" :options="options" :indicator-icon="CircleCheck" label="정렬 기준" />
</template>
