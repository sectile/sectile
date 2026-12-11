<script setup lang="ts">
const cards = Array.from({ length: 200 }, (_, index) => ({
  id: index + 1,
  lines: 1 + (index % 3),
}))
</script>

<template>
  <UIVirtualMasonry
    data-opus-virtual-layout-motion
    :items="cards"
    :get-i-d="card => card.id"
    :initial-viewport="{ x: 0, y: 0, width: 360, height: 272 }"
    :min-lane-size="104" :max-lanes="4" :lane-gap="8"
    :estimate-item-size="card => 36 + card.lines * 20"
    :item-gap="8"
    aria-label="반응형 메모 카드"
  >
    <template #item="{ value }">
      <article>
        <strong>메모 {{ value.id }}</strong>
        <div v-for="line in value.lines" :key="line">본문 {{ line }}</div>
      </article>
    </template>
  </UIVirtualMasonry>
</template>
