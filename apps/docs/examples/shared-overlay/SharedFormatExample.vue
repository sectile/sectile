<script setup lang="ts">
const formats = [
  { value: 'pdf', name: '인쇄용 PDF', detail: 'A4 문서, 재단 여백 3 mm' },
  { value: 'png', name: '화면용 PNG', detail: '가로 1200 px, 투명 배경' },
]
</script>

<template>
  <UISharedPopover label="파일 형식 정보">
    <template #default="{ trigger }">
      <div class="format-buttons">
        <UIButton v-for="format in formats" :key="format.value" v-bind="trigger(format.value)" size="sm" variant="outline">
          {{ format.name }}
        </UIButton>
      </div>
    </template>
    <template #content="{ value }">
      <template v-for="format in formats" :key="format.value">
        <template v-if="format.value === value">
          <UIPopoverTitle>{{ format.name }}</UIPopoverTitle>
          <UIPopoverDescription>{{ format.detail }}</UIPopoverDescription>
        </template>
      </template>
    </template>
  </UISharedPopover>
</template>

<style scoped>
.format-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs);
}
</style>
