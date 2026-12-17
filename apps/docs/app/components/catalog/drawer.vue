<script setup lang="ts">
import { PanelRight } from '@lucide/vue'
</script>

<template>
  <UIDrawer
    trigger-label="오른쪽 드로어 열기"
    :trigger-icon="PanelRight"
    side="right"
    :swipe-to-dismiss="false"
    title="오른쪽 드로어"
    description="본문과 하단 동작을 함께 배치할 수 있습니다."
  >
    <template #body><WireframePlaceholder block size="lg" /></template>
    <template #footer-leading><WireframePlaceholder class="footer-note" /></template>
    <template #actions="{ close }"><UIButton variant="outline" @click="close()">닫기</UIButton></template>
  </UIDrawer>
</template>

<style scoped>
.footer-note {
  --wireframe-inline-size: 5rem;
}
</style>
