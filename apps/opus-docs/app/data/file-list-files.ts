import type { FileListItem } from "@connextable/ui";

export const fileListFiles: readonly FileListItem[] = [
  {
    id: "flowers",
    name: "보랏빛 꽃 사진.jpg",
    contentType: "image/jpeg",
    size: 95_628,
    modifiedAt: "2026-11-29T10:15:00+09:00",
    thumbnailUrl: "/lightbox/purple-flowers.jpg",
    previewUrl: "/lightbox/purple-flowers.jpg",
    downloadUrl: "/lightbox/purple-flowers.jpg",
  },
  {
    id: "bees",
    name: "꽃밭의 벌을 가까이에서 촬영한 원본 이미지.jpg",
    contentType: "image/jpeg",
    size: 97_989,
    modifiedAt: "2026-11-28T16:30:00+09:00",
    thumbnailUrl: "/lightbox/bees.jpg",
    previewUrl: "/lightbox/bees.jpg",
    downloadUrl: "/lightbox/bees.jpg",
  },
  {
    id: "sources",
    name: "미디어 출처.md",
    contentType: "text/markdown",
    size: 1248,
    modifiedAt: "2026-11-27T11:00:00+09:00",
    previewUrl: "/lightbox/SOURCES.md",
    downloadUrl: "/lightbox/SOURCES.md",
  },
];
