<script setup lang="ts">
import { createTextMatcher } from '@sectile/opus'
import { ref, shallowRef, watch } from 'vue'

const allCities = ['서울', '세종', '부산', '수원', '광주']
const query = ref('')
const loading = ref(false)
const items = shallowRef<{ id: string; label: string }[]>([])

watch(query, (value, _, onCleanup) => {
  loading.value = true
  const timer = setTimeout(() => {
    const matcher = createTextMatcher(value)
    items.value = allCities.filter(name => matcher.test(name)).map(name => ({ id: name, label: name }))
    loading.value = false
  }, 350)
  onCleanup(() => clearTimeout(timer))
}, { immediate: true })
</script>

<template>
  <UICombobox
    v-model:input-value="query"
    :items="loading ? [] : items"
    :matches="false"
    label="도시 검색"
    placeholder="도시 입력"
    :empty-label="loading ? '도시를 찾는 중' : '해당 도시는 없습니다.'"
  />
</template>
