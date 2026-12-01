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
    summary: "목록의 보기 방식과 선택 상태를 연결하고, 선택한 항목의 상세를 옆 패널에 표시합니다.",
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
    summary: "전체 화면의 사이드바와 패널 내부 사이드바에 서로 다른 탐색을 배치합니다.",
    load: () => import("../components/examples/DashboardNavigationExample.vue"),
  },
  {
    id: "workspace-example", layout: "workspace", title: "작업 탭을 전환하고 캔버스 탐색하기",
    summary: "탭을 전환하거나 재정렬합니다. 각 캔버스의 좌표 단위와 위치, 배율을 개별적으로 설정할 수 있습니다.",
    panels: true,
    previewProps: { fitOnOpen: true },
    load: () => import("../components/examples/WorkspaceExample.vue"),
  },
  {
    id: "workspace-property", layout: "workspace", title: "속성 패널에서 캔버스 요소 편집하기",
    summary: "속성 패널의 편집값을 캔버스 요소에 반영하고, 도구 레일에서 가이드 표시를 제어합니다.",
    load: () => import("../components/examples/WorkspacePropertyExample.vue"),
  },
];

export const layoutExampleById = new Map(layoutExamples.map(example => [example.id, example]));
