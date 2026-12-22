import type { FileListItem } from '@sectile/opus'

export const fileListFiles: readonly FileListItem[] = [
  {
    id: 'flowers',
    name: '보랏빛 꽃 사진.jpg',
    contentType: 'image/jpeg',
    size: 95_628,
    modifiedAt: '2026-11-29T10:15:00+09:00',
    thumbnailURL: '/lightbox/purple-flowers.jpg',
    previewURL: '/lightbox/purple-flowers.jpg',
    downloadURL: '/lightbox/purple-flowers.jpg',
  },
  {
    id: 'bees',
    name: '꽃밭의 벌을 가까이에서 촬영한 원본 이미지.jpg',
    contentType: 'image/jpeg',
    size: 97_989,
    modifiedAt: '2026-11-28T16:30:00+09:00',
    thumbnailURL: '/lightbox/bees.jpg',
    previewURL: '/lightbox/bees.jpg',
    downloadURL: '/lightbox/bees.jpg',
  },
  {
    id: 'sources',
    name: '미디어 출처.md',
    contentType: 'text/markdown',
    size: 1248,
    modifiedAt: '2026-11-27T11:00:00+09:00',
    previewURL: '/lightbox/SOURCES.md',
    downloadURL: '/lightbox/SOURCES.md',
  },
]
