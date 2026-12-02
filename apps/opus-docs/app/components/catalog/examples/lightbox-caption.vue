<script setup lang="ts">
import type { LightboxItem } from "@connextable/ui"
import { Check, Copy } from "@lucide/vue"
import { flowering, pinkFlower } from "~/data/lightbox-media"

function captionText({ label, description }: LightboxItem) {
  return description ? `${label}\n${description}` : label
}
</script>

<template>
  <UILightbox :items="[pinkFlower, flowering]" label="정원 관찰 자료">
    <template #default="{ openAt }">
      <UIButton variant="outline" aria-haspopup="dialog" @click="openAt(0, $event)">
        관찰 자료 보기
      </UIButton>
    </template>

    <template #caption="{ item }">
      <div class="media-caption">
        <div class="media-caption__description">
          <strong>{{ item.label }}</strong>
          <p v-if="item.description">{{ item.description }}</p>
        </div>
        <UICopyToClipboard :value="captionText(item)" v-slot="{ action, copied, status }">
          <div class="media-caption__actions">
            <UIButton :action="action" :icon="copied ? Check : Copy" variant="outline" size="sm">
              {{ copied ? '복사 완료' : '캡션 복사' }}
            </UIButton>
            <small v-if="status === 'failed'">캡션을 복사하지 못했습니다.</small>
          </div>
        </UICopyToClipboard>
      </div>
    </template>
  </UILightbox>
</template>

<style scoped>
.media-caption {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-sm);
  padding: var(--ui-space-2xs);
}

.media-caption__description {
  flex: 1 1 12rem;
  min-inline-size: 0;
}

.media-caption__description p {
  margin: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.media-caption__actions {
  display: grid;
  justify-items: end;
  gap: var(--ui-space-2xs);
  margin-inline-start: auto;
}
</style>
