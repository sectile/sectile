<script setup lang="ts">

let nextID = 0
</script>

<template>
  <div class="portal-boundary">
    <UIToastProvider :hotkey="false" close-label="포털 알림 닫기" v-slot="{ toasts, toast }">
      <UIButton @click="toast({ id: `portal-${++nextID}`, title: '작업이 저장됐습니다.' })">알림 표시</UIButton>
      <UIToastPortal>
        <UIToastViewport label="포털 알림">
          <UIToast v-for="item in toasts" :key="item.id" :value="item.id">
            <UIToastTitle />
            <UIToastClose>닫기</UIToastClose>
          </UIToast>
        </UIToastViewport>
      </UIToastPortal>
    </UIToastProvider>
  </div>
</template>

<style scoped>
.portal-boundary {
  contain: paint;
  padding: var(--opus-space-md);
  border: 1px dashed var(--opus-color-border);
  border-radius: var(--opus-control-radius);
}
</style>
