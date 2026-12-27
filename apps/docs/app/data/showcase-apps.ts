import type { Component } from 'vue'

interface ShowcaseApp {
  id: string
  title: string
  description: string
  load: () => Promise<{ default: Component }>
}

export const showcaseApps: readonly ShowcaseApp[] = [
  {
    id: 'orders',
    title: '주문 운영',
    description: '출고할 주문을 확인하고 배송 상태를 바꿉니다.',
    load: () => import('../components/showcase/OrderDesk.vue'),
  },
  {
    id: 'studio',
    title: '포스터 스튜디오',
    description: '포스터와 소셜 시안을 편집하고 결과를 미리 봅니다.',
    load: () => import('../components/showcase/PosterStudio.vue'),
  },
  {
    id: 'bookings',
    title: '촬영실 예약',
    description: '날짜를 선택하고 촬영실에서 예약 가능한 시간을 찾습니다.',
    load: () => import('../components/showcase/BookingDesk.vue'),
  },
  {
    id: 'inbox',
    title: '고객 문의함',
    description: '문의별로 답변을 작성하고 초안을 유지하며 다른 문의로 이동합니다.',
    load: () => import('../components/showcase/SupportInbox.vue'),
  },
  {
    id: 'print-queue',
    title: '인쇄 대기열',
    description: '인쇄 작업의 순서를 바꾸고 진행 중인 출력을 멈추거나 이어서 실행합니다.',
    load: () => import('../components/showcase/PrintQueue.vue'),
  },
  {
    id: 'settings',
    title: '작업 공간 설정',
    description: '촘촘한 밀도로 만든 앱의 설정 화면입니다. 밀도와 화면 모드를 바꾸면 이 앱에만 적용됩니다.',
    load: () => import('../components/showcase/WorkspaceSettings.vue'),
  },
  {
    id: 'editor',
    title: '문서 편집기',
    description: '문서 목록, 탭, 명령 검색과 도우미를 한 창에 두고 글을 씁니다.',
    load: () => import('../components/showcase/WritingEditor.vue'),
  },
  {
    id: 'product',
    title: '꽃집 상품',
    description: '넉넉한 밀도로 만든 상품 화면에서 크기와 포장을 고르고 장바구니에 담습니다.',
    load: () => import('../components/showcase/FlowerShop.vue'),
  },
]
