<script setup lang="ts">
import { SlidersHorizontal } from "@lucide/vue";
import { ref } from "vue";

const highlighted = ref(false);
</script>

<template>
  <div class="popover-preview">
    <UIBadge :tone="highlighted ? 'accent' : 'neutral'">표시 상태</UIBadge>
    <UIPopover trigger-label="표시 설정" :trigger-icon="SlidersHorizontal" title="표시 설정" side="bottom" align="end">
      <template #body="{ close }">
        <div class="popover-controls">
          <UISwitch v-model="highlighted" label="강조" />
          <UIButton size="sm" variant="outline" @click="close()">닫기</UIButton>
        </div>
      </template>
    </UIPopover>
  </div>
</template>

<style scoped>
.popover-preview,
.popover-controls {
  display: flex;
  align-items: center;
  gap: var(--ui-space-sm);
}
</style>
