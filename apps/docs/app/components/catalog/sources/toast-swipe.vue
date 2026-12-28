<script lang="ts">
export const directions = [
  { value: 'left', label: '왼쪽' },
  { value: 'right', label: '오른쪽' },
  { value: 'up', label: '위' },
  { value: 'down', label: '아래' },
] as const
</script>

<script setup lang="ts">
import type { ToastProviderSlotProps } from '@sectile/opus'
import { computed } from 'vue'

const { selected = 'right', longerSwipe = false } = defineProps<{ selected?: string | null; longerSwipe?: boolean }>()

const direction = computed(() => directions.find(({ value }) => value === selected) ?? directions[1])

let nextID = 0

function showSwipeNotice(toast: ToastProviderSlotProps['toast']) {
  toast({
    id: `swipe-${++nextID}`,
    title: '스와이프로 닫기',
    description: '알림 본문을 선택한 방향으로 밀어 보세요.',
  })
}
</script>

<template>
  <UIToastProvider :hotkey="false" :default-duration-ms="null" :max-visible="1"
    :swipe-direction="direction.value" :swipe-threshold="longerSwipe ? 80 : 40" close-label="알림 닫기"
    v-slot="{ toasts, toast }"
  >
    <UIButton @click="showSwipeNotice(toast)">스와이프 알림 표시</UIButton>
    <UIToastViewport class="swipe-viewport" position="bottom-center" label="스와이프 알림">
      <UIToast v-for="item in toasts" :key="item.id" :value="item.id">
        <div>
          <UIToastTitle />
          <UIToastDescription />
        </div>
        <UIToastClose>닫기</UIToastClose>
      </UIToast>
    </UIToastViewport>
  </UIToastProvider>
</template>

<style scoped>
.swipe-viewport {
  --opus-toast-block-offset: 5rem;
}
</style>
