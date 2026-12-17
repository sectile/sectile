<script setup lang="ts">
const { overflow = 'scroll', scrollButtons = false, orientation = 'horizontal' } = defineProps<{
  overflow?: 'scroll' | 'wrap'
  scrollButtons?: boolean
  orientation?: 'horizontal' | 'vertical'
}>()
const tab = defineModel<string>({ default: 'overview' })

const sections = [
  { value: 'overview', label: '개요' },
  { value: 'activity', label: '활동' },
  { value: 'issues', label: '이슈' },
  { value: 'reviews', label: '리뷰' },
  { value: 'releases', label: '릴리스' },
  { value: 'deployments', label: '배포' },
  { value: 'security', label: '보안' },
  { value: 'insights', label: '분석' },
  { value: 'members', label: '멤버' },
  { value: 'billing', label: '결제' },
  { value: 'audit', label: '감사 로그' },
  { value: 'webhooks', label: '웹훅' },
  { value: 'settings', label: '설정' },
]
</script>

<template>
  <UITabs class="project-tabs" :class="{ 'project-tabs--vertical': orientation === 'vertical' }" v-model="tab" :items="sections" :overflow :scroll-buttons :orientation label="프로젝트 섹션">
    <template #panel>
      <!-- The selected section's content goes here. -->
      <WireframePlaceholder block size="lg" />
    </template>
  </UITabs>
</template>

<style scoped>
/* Narrower than the thirteen tabs, so they overflow. */
.project-tabs {
  inline-size: 28rem;
  max-inline-size: 100%;
}

.project-tabs--vertical {
  block-size: 14rem;
}
</style>
