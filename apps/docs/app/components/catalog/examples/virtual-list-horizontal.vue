<script setup lang="ts">

const rows = Array.from({ length: 1000 }, (_, index) => ({
  id: index + 1,
  title: `월별 기록 #${index + 1}`,
}))
</script>

<template>
  <UIVirtualList axis="horizontal" style="--opus-virtual-height: 5rem"
    :items="rows"
    :get-i-d="(row: typeof rows[number]) => row.id"
    :item-size="140"
    aria-label="가로로 이어지는 변경 기록"
  >
    <template #item="{ value: row }">{{ row.title }}</template>
  </UIVirtualList>
</template>
