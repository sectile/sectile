<script setup lang="ts">
import { Maximize, Minimize } from '@lucide/vue'
import { ref } from 'vue'

const feedback = ref('')

async function toggle(active: boolean, enter: () => Promise<{ ok: boolean }>, exit: () => Promise<{ ok: boolean }>) {
  feedback.value = ''
  const result = await (active ? exit() : enter())
  if (!result.ok) feedback.value = active ? '전체 화면을 닫지 못했습니다.' : '전체 화면을 열지 못했습니다.'
}
</script>

<template>
  <UIFullscreen as-child v-slot="{ snapshot, enter, exit }">
    <section class="fullscreen-preview" aria-label="전체 화면 미리보기">
      <header class="fullscreen-preview__header">
        <strong>전체 화면 미리보기</strong>
        <UIButton
          size="sm"
          variant="outline"
          :icon="snapshot?.active ? Minimize : Maximize"
          :disabled="!snapshot?.available"
          :loading="Boolean(snapshot?.pending)"
          @click="toggle(snapshot?.active ?? false, enter, exit)"
        >
          {{ snapshot?.active ? '전체 화면 닫기' : '전체 화면으로 보기' }}
        </UIButton>
      </header>
      <div class="fullscreen-preview__stage">
        <WireframePlaceholder class="fullscreen-preview__placeholder" block />
      </div>
      <p v-if="feedback || (snapshot && !snapshot.available)" class="fullscreen-preview__feedback" role="status">
        {{ feedback || '현재 환경에서는 전체 화면을 사용할 수 없습니다.' }}
      </p>
    </section>
  </UIFullscreen>
</template>

<style scoped>
.fullscreen-preview {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  inline-size: min(100%, 38rem);
  overflow: hidden;
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-surface);
}

.fullscreen-preview__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm);
  padding: var(--opus-space-md);
}

.fullscreen-preview__stage {
  display: grid;
  min-block-size: min(14rem, 45dvh);
  padding: var(--opus-space-md);
  overflow: hidden;
}

/* The stage sets the height, so the placeholder fills it instead of keeping its own shape. */
.fullscreen-preview__stage > .fullscreen-preview__placeholder {
  aspect-ratio: auto;
}

.fullscreen-preview__feedback {
  margin: 0;
  padding: var(--opus-space-md);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}

.fullscreen-preview:fullscreen {
  inline-size: 100%;
  block-size: 100%;
  border: 0;
  border-radius: 0;
}

</style>
