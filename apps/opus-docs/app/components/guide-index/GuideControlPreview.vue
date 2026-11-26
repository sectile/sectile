<script setup lang="ts">
import { Bell, BellOff } from "@lucide/vue";

defineProps<{ scene: string }>();

const buttonVariants = ["solid", "soft", "outline", "ghost"] as const;
const spinners = ["arc", "spoke", "wave"] as const;
</script>

<template>
  <div v-if="scene === 'button'" class="guide-control-preview__buttons">
    <UIButton v-for="variant in buttonVariants" :key="variant" :variant="variant" size="sm">{{ variant }}</UIButton>
  </div>
  <div v-else-if="scene === 'toggle-button'" class="guide-control-preview__row">
    <UIToggleButton :model-value="false" :icon="BellOff" variant="outline" size="sm">꺼짐</UIToggleButton>
    <UIToggleButton :model-value="true" :icon="Bell" variant="soft" size="sm">켜짐</UIToggleButton>
  </div>
  <div v-else-if="scene === 'input'" class="guide-control-preview__stack">
    <UIInput model-value="프로젝트 이름" label="테두리형 입력" variant="outline" size="sm" />
    <UIInput model-value="검토 메모" label="배경형 입력" variant="soft" size="sm" />
  </div>
  <UIPinInput v-else-if="scene === 'pin-input'" :length="4" model-value="123" label="인증 코드" />
  <div v-else-if="scene === 'checkbox'" class="guide-control-preview__stack">
    <UICheckbox :model-value="false" label="선택 안 함" size="sm" />
    <UICheckbox :model-value="true" label="선택함" size="sm" />
    <UICheckbox model-value="indeterminate" label="일부 선택" size="sm" />
  </div>
  <div v-else-if="scene === 'switch'" class="guide-control-preview__stack">
    <UISwitch :model-value="true" label="댓글 알림" variant="outline" size="sm" />
    <UISwitch :model-value="false" label="외부 공유" variant="outline" size="sm" />
  </div>
  <div v-else-if="scene === 'spinner'" class="guide-control-preview__row">
    <span v-for="variant in spinners" :key="variant" class="guide-control-preview__indicator">
      <UISpinner :variant="variant" label="불러오는 중" />
      <code>{{ variant }}</code>
    </span>
  </div>
  <div v-else-if="scene === 'file-input'" class="guide-control-preview__stack">
    <UIFileInput variant="compact" label="파일 선택" :clearable="false" />
    <UIFileInput variant="dropzone" label="파일 놓기" :clearable="false" />
  </div>
</template>

<style scoped>
.guide-control-preview__buttons {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--ui-space-sm);
  inline-size: min(100%, 15rem);
}

.guide-control-preview__stack {
  display: grid;
  gap: var(--ui-space-sm);
  inline-size: min(100%, 16rem);
}

.guide-control-preview__row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--ui-space-md);
}

.guide-control-preview__indicator {
  display: grid;
  justify-items: center;
  gap: var(--ui-space-sm);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}
</style>
