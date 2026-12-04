<script setup lang="ts">
const sequential = defineModel<boolean>("sequential", { default: false });

const notes = Array.from({ length: 120 }, (_, index) => ({
  id: index + 1,
  lines: [4, 1, 2, 4, 1][index % 5]!,
}));
</script>

<template>
  <div>
    <UIVirtualMasonry
      data-ui-virtual-layout-motion
      :items="notes"
      :get-i-d="note => note.id"
      :initial-viewport="{ x: 0, y: 0, width: 360, height: 272 }"
      :lanes="2" :lane-gap="8"
      :estimate-item-size="note => 36 + note.lines * 20"
      :placement="sequential ? 'round-robin' : 'shortest'"
      :item-gap="8"
      aria-label="메모 카드"
    >
      <template #item="{ value }">
        <article>
          <strong>메모 {{ value.id }}</strong>
          <div v-for="line in value.lines" :key="line">본문 {{ line }}</div>
        </article>
      </template>
    </UIVirtualMasonry>
  </div>
</template>
