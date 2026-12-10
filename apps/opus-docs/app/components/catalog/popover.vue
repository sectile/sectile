<script setup lang="ts">
import { SlidersHorizontal } from "@lucide/vue";
import { ref } from "vue";

const highlighted = ref(false);
</script>

<template>
  <div class="popover-preview">
    <UIBadge :tone="highlighted ? 'accent' : 'neutral'">표시 상태</UIBadge>
    <UIPopover trigger-label="표시 설정" :trigger-icon="SlidersHorizontal" title="표시 설정" side="bottom" align="end" close-button>
      <template #body>
        <UISwitch v-model="highlighted" label="강조" />
      </template>
    </UIPopover>
  </div>
</template>

<style scoped>
.popover-preview {
  display: flex;
  align-items: center;
  gap: var(--ui-space-sm);
}
</style>
