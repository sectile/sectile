<script lang="ts">
const topics = ['키보드 탐색 점검', '시안 비교', '색상 대비 측정', '테스트 기기 기록']

// Review notes from December, four a day.
export const notes = Array.from({ length: 60 }, (_, index) => ({
  id: index + 1,
  title: `${topics[index % topics.length]}, 12월 ${1 + Math.floor(index / 4)}일`,
}))
</script>

<script setup lang="ts">
const expanded = defineModel<number>('expanded')
</script>

<template>
  <UIVirtualMasonry
    :items="notes"
    :get-i-d="note => note.id"
    :initial-viewport="{ x: 0, y: 0, width: 708, height: 270 }"
    :min-lane-size="128" :max-lanes="3" :lane-gap="8"
    :estimate-item-size="note => note.title.length > 16 ? 66 : 54"
    :item-gap="8"
    aria-label="검토 메모"
  >
    <template #item="{ value: note }">
      <UIDisclosure :model-value="expanded === note.id" @update:model-value="expanded = $event ? note.id : undefined">
        <UIDisclosureTrigger variant="ghost" size="sm">{{ note.title }}</UIDisclosureTrigger>
        <UIDisclosureContent flush>
          <div class="note-body">
            <WireframePlaceholder block size="sm" />
          </div>
        </UIDisclosureContent>
      </UIDisclosure>
    </template>
  </UIVirtualMasonry>
</template>

<style scoped>
.note-body {
  min-block-size: 5rem;
}
</style>
