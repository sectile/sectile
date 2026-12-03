import type { Component } from "vue";

export type LayoutExample = {
  id: string;
  layout: "dashboard" | "workspace";
  title: string;
  summary: string;
  panels?: boolean;
  previewProps?: Readonly<Record<string, unknown>>;
  load: () => Promise<{ default: Component }>;
};

export const layoutExamples: readonly LayoutExample[] = [
  {
    id: "dashboard-example", layout: "dashboard", title: "목록 선택을 상세 패널에 연결하기",
    summary: "목록 보기와 선택 상태를 연결해 선택한 항목을 옆 패널에 표시합니다.",
    panels: true,
    load: () => import("../components/examples/DashboardProjectsExample.vue"),
  },
  {
    id: "dashboard-aside", layout: "dashboard", title: "목록 옆에 상세 패널 배치하기",
    summary: "선택한 항목의 상세 정보를 aside 슬롯에 배치합니다.",
    load: () => import("../components/examples/DashboardAsideExample.vue"),
  },
  {
    id: "dashboard-navigation", layout: "dashboard", title: "전체 탐색과 패널 탐색 배치하기",
    summary: "바깥 사이드바와 패널 안쪽에 탐색을 나누어 배치합니다.",
    load: () => import("../components/examples/DashboardNavigationExample.vue"),
  },
  {
    id: "workspace-example", layout: "workspace", title: "작업 탭을 전환하고 캔버스 탐색하기",
    summary: "작업 탭을 재정렬하고 캔버스마다 단위, 위치, 배율을 설정합니다.",
    panels: true,
    previewProps: { fitOnOpen: true },
    load: () => import("../components/examples/WorkspaceExample.vue"),
  },
  {
    id: "workspace-property", layout: "workspace", title: "속성 패널에서 캔버스 요소 편집하기",
    summary: "속성 패널에서 캔버스 요소를 편집하고 도구 레일에서 가이드를 전환합니다.",
    load: () => import("../components/examples/WorkspacePropertyExample.vue"),
  },
];

export const layoutExampleById = new Map(layoutExamples.map(example => [example.id, example]));
