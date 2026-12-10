<script setup lang="ts">
import { Plus } from "@lucide/vue";

const emit = defineEmits<{ activate: [label: string] }>();
</script>

<template>
  <div class="icon-button-shapes">
    <UIIconButton :icon="Plus" label="정사각형 버튼으로 추가" @click="emit('activate', '정사각형 버튼 실행')" />
    <UIIconButton :icon="Plus" label="원형 버튼으로 추가" shape="circle" @click="emit('activate', '원형 버튼 실행')" />
  </div>
</template>

<style scoped>
.icon-button-shapes {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-sm);
}
</style>
