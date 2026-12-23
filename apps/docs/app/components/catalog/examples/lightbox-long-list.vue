<script setup lang="ts">
const observationMedia = [
  {
    'id': 'pink-flower',
    'kind': 'image',
    'label': '연분홍 꽃잎',
    'description': '봄에 핀 꽃의 겹친 꽃잎을 가까이에서 촬영했습니다.',
    'src': '/lightbox/pink-flower.jpg',
    'alt': '넓고 연분홍빛을 띠는 꽃잎 여러 장이 겹쳐 있는 모습'
  },
  {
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
  },
  {
    'id': 'bees',
    'kind': 'image',
    'label': '꽃에 내려앉은 벌',
    'description': '세로 사진입니다. 벌과 꽃잎이 잘리지 않도록 사진 전체를 표시합니다.',
    'src': '/lightbox/bees.jpg',
    'alt': '보랏빛 꽃 안쪽에 모인 벌'
  },
  {
    'id': 'purple-flowers',
    'kind': 'image',
    'label': '보랏빛 꽃 무리',
    'description': '여러 송이가 한데 모여 있는 모습입니다.',
    'src': '/lightbox/purple-flowers.jpg',
    'alt': '작은 보랏빛 꽃 여러 송이가 화면 안에 모여 있는 모습'
  }
] as const

// The same four subjects recorded every day for twenty days from April 1.
const items = Array.from({ length: 20 }, (_, batch) =>
  observationMedia.map((item, index) => {
    const position = batch * observationMedia.length + index + 1
    return { ...item, id: `${item.id}-${position}`, label: `${item.label}, 4월 ${batch + 1}일` }
  }),
).flat()
</script>

<template>
  <UILightbox :items="items" title="정원 관찰 자료" :loop="false">
    <template #default="{ openAt }">
      <UIButton variant="outline" aria-haspopup="dialog" @click="openAt(0, $event)">
        미디어 {{ items.length }}개 보기
      </UIButton>
    </template>
  </UILightbox>
</template>
