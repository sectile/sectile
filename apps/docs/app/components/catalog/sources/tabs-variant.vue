<script setup lang="ts">
const { variant = 'underline' } = defineProps<{ variant?: 'underline' | 'soft' }>()
const tab = defineModel<string>({ default: 'overview' })

const sections = [
  { value: 'overview', label: '개요' },
  { value: 'activity', label: '활동' },
  { value: 'members', label: '멤버' },
  { value: 'settings', label: '설정' },
]
</script>

<template>
  <UITabs v-model="tab" :items="sections" :variant label="프로젝트 섹션">
    <template #panel>
      <!-- Place the selected section's content here. -->
      <WireframePlaceholder block size="lg" />
    </template>
  </UITabs>
</template>
