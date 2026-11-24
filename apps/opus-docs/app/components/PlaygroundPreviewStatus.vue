<script setup lang="ts">
import { ref, watch } from "vue";

const props = defineProps<{ loading: boolean; failed: boolean; tall?: boolean }>();
defineEmits<{ retry: [] }>();

const showLoading = ref(false);
watch(() => props.loading, (loading, _, onCleanup) => {
  if (!loading) {
    showLoading.value = false;
    return;
  }

  const timer = setTimeout(() => { showLoading.value = true; }, 300);
  onCleanup(() => clearTimeout(timer));
}, { immediate: true });
</script>

<template>
  <div class="playground-preview-status" :class="{ 'playground-preview-status--tall': tall }">
    <template v-if="showLoading">
      <UISpinner />
      <span role="status">예제를 불러오는 중입니다.</span>
    </template>
    <template v-else-if="failed">
      <span role="status">예제를 불러오지 못했습니다.</span>
      <UIButton variant="outline" size="sm" @click="$emit('retry')">다시 시도</UIButton>
    </template>
  </div>
</template>

<style scoped>
.playground-preview-status {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: var(--ui-space-sm);
  min-block-size: 3rem;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.playground-preview-status--tall {
  min-block-size: var(--ui-chart-plot-height, 17rem);
}
</style>
