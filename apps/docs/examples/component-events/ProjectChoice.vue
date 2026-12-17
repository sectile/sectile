<script setup lang="ts">
const expanded = defineModel<boolean>('expanded', { required: true })
const emit = defineEmits<{ 'select': [context: { readonly value: string }] }>()
const projects = ['봄 캠페인', '제품 안내서']
</script>

<template>
  <UIDisclosure v-model="expanded">
    <UIDisclosureTrigger size="sm">프로젝트 선택</UIDisclosureTrigger>
    <UIDisclosureContent>
      <div class="project-choice">
        <UIButton v-for="project in projects" :key="project" size="sm" @click="emit('select', { value: project })">
          {{ project }}
        </UIButton>
      </div>
    </UIDisclosureContent>
  </UIDisclosure>
</template>

<style scoped>
.project-choice {
  display: grid;
  justify-items: start;
  gap: var(--opus-space-sm);
}
</style>
