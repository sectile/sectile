<script setup lang="ts">
import { UIButton, UIFullscreen } from "@connextable/ui";
import { Maximize, Minimize } from "@lucide/vue";
import { ref } from "vue";
import { pinkFlower } from "~/data/lightbox-media";

const feedback = ref("");

async function toggle(active: boolean, enter: () => Promise<{ ok: boolean }>, exit: () => Promise<{ ok: boolean }>) {
  feedback.value = "";
  const result = await (active ? exit() : enter());
  if (!result.ok) feedback.value = active ? "전체 화면을 닫지 못했습니다." : "전체 화면을 열지 못했습니다.";
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIFullscreen as-child v-slot="{ snapshot, enter, exit }">
      <section class="fullscreen-preview" aria-label="사진 미리보기">
        <header class="fullscreen-preview__header">
          <strong>{{ pinkFlower.label }}</strong>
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
          <img :src="pinkFlower.src" :alt="pinkFlower.alt" width="1280" height="853" />
        </div>
        <p v-if="feedback || (snapshot && !snapshot.available)" class="fullscreen-preview__feedback" role="status">
          {{ feedback || '현재 환경에서는 전체 화면을 사용할 수 없습니다.' }}
        </p>
      </section>
    </UIFullscreen>
  </PlaygroundExample>
</template>

<style scoped>
.fullscreen-preview {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  inline-size: min(100%, 38rem);
  overflow: hidden;
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-color-surface);
}

.fullscreen-preview__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm);
  padding: var(--ui-space-md);
}

.fullscreen-preview__stage {
  display: grid;
  min-block-size: 0;
  place-items: center;
  overflow: hidden;
  background: var(--ui-color-text);
}

.fullscreen-preview__stage img {
  display: block;
  inline-size: 100%;
  block-size: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}

.fullscreen-preview__feedback {
  margin: 0;
  padding: var(--ui-space-md);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.fullscreen-preview:fullscreen {
  inline-size: 100%;
  block-size: 100%;
  border: 0;
  border-radius: 0;
}

.fullscreen-preview:fullscreen .fullscreen-preview__stage img {
  block-size: 100%;
  min-block-size: 0;
  aspect-ratio: auto;
  object-fit: contain;
}
</style>
