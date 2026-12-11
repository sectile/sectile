<script setup lang="ts">
import type { LightboxItem } from '@sectile/opus'
import { Check, Copy } from '@lucide/vue'
const flowering = {
  'id': 'flowering',
  'kind': 'video',
  'label': '꽃봉오리가 열리는 순간',
  'description': '꽃이 피는 과정을 약 5초로 압축한 영상입니다.',
  'poster': '/lightbox/flower-poster.jpg',
  'sources': [
    {
      'src': '/lightbox/flower.m3u8',
      'type': 'application/vnd.apple.mpegurl'
    },
    {
      'src': '/lightbox/flower.mp4',
      'type': 'video/mp4'
    }
  ],
  'downloadSrc': '/lightbox/flower.mp4'
} as const
const pinkFlower = {
  'id': 'pink-flower',
  'kind': 'image',
  'label': '연분홍 꽃잎',
  'description': '봄에 핀 꽃의 겹친 꽃잎을 가까이에서 촬영했습니다.',
  'src': '/lightbox/pink-flower.jpg',
  'alt': '넓고 연분홍빛을 띠는 꽃잎 여러 장이 겹쳐 있는 모습'
} as const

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
  gap: var(--opus-space-sm);
  padding: var(--opus-space-2xs);
}

.media-caption__description {
  flex: 1 1 12rem;
  min-inline-size: 0;
}

.media-caption__description p {
  margin: 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}

.media-caption__actions {
  display: grid;
  justify-items: end;
  gap: var(--opus-space-2xs);
  margin-inline-start: auto;
}
</style>
