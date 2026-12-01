import type { Component } from "vue";

interface ShowcaseApp {
  id: string;
  title: string;
  description: string;
  load: () => Promise<{ default: Component }>;
}

export const showcaseApps: readonly ShowcaseApp[] = [
  {
    id: "orders",
    title: "주문 운영",
    description: "출고할 주문의 품목과 배송 정보를 확인하고 상태를 변경합니다. 변경 결과는 주문 목록과 배송 이력에 반영됩니다.",
    load: () => import("../components/showcase/OrderDesk.vue"),
  },
  {
    id: "studio",
    title: "포스터 스튜디오",
    description: "인쇄용 포스터와 소셜 시안의 문구와 배색을 편집하고, 가이드와 선택 표시를 숨긴 결과를 미리 봅니다.",
    load: () => import("../components/showcase/PosterStudio.vue"),
  },
  {
    id: "bookings",
    title: "촬영실 예약",
    description: "달력에서 날짜를 고르고 촬영실의 빈 시간을 예약합니다. 같은 방의 예약된 시간은 선택할 수 없습니다.",
    load: () => import("../components/showcase/BookingDesk.vue"),
  },
  {
    id: "inbox",
    title: "고객 문의함",
    description: "문의별 대화를 읽고 답변을 작성합니다. 작성 중인 답변을 유지하면서 다른 문의로 이동할 수 있습니다.",
    load: () => import("../components/showcase/SupportInbox.vue"),
  },
  {
    id: "print-queue",
    title: "인쇄 대기열",
    description: "인쇄할 작업의 순서를 바꾸고, 출력 매수를 보면서 작업을 일시 정지하거나 이어서 실행합니다.",
    load: () => import("../components/showcase/PrintQueue.vue"),
  },
];
