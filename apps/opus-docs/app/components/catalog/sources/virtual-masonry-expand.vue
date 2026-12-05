<script setup lang="ts">
const expanded = defineModel<number>("expanded");

const notes = Array.from({ length: 60 }, (_, index) => ({
  id: index + 1,
  title: ["탐색 키보드 점검", "시안 비교", "색상 대비 측정", "테스트 기기 기록"][index % 4],
}));
</script>

<template>
  <UIVirtualMasonry
    :items="notes"
    :get-i-d="note => note.id"
    :initial-viewport="{ x: 0, y: 0, width: 400, height: 288 }"
    :min-lane-size="128" :max-lanes="3" :lane-gap="8"
    :item-gap="8"
    data-ui-virtual-layout-motion
    aria-label="검토 메모"
  >
    <template #item="{ value: note }">
      <UIDisclosure :model-value="expanded === note.id" @update:model-value="expanded = $event ? note.id : undefined">
        <UIDisclosureTrigger variant="ghost" size="sm">{{ note.title }} #{{ note.id }}</UIDisclosureTrigger>
        <UIDisclosureContent flush>
          <div style="min-block-size: 5rem">
            <WireframePlaceholder block size="sm" />
          </div>
        </UIDisclosureContent>
      </UIDisclosure>
    </template>
  </UIVirtualMasonry>
</template>
