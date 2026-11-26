type DashboardPart = Exclude<
  Extract<keyof typeof import("@connextable/ui"), `Dashboard${string}`>,
  "Dashboard"
>;

export const dashboardParts = {
  DashboardSidebar: "탐색 그룹을 담고 좁은 화면에서 메뉴를 접습니다. 접힌 사이드바의 헤더와 토글 버튼 위치를 지정할 수 있습니다.",
  DashboardNavGroup: "사이드바의 메뉴 항목을 묶습니다. 제목은 필요할 때 지정합니다.",
  DashboardNavItem: "메뉴의 이름, 대표 미디어, 설명과 현재 위치를 표시하며 하위 메뉴를 담을 수 있습니다.",
  DashboardPanel: "본문을 담는 패널입니다. 헤더, 툴바, 안쪽 사이드바와 푸터를 각각 넣을 수 있습니다.",
  DashboardNavbar: "패널 상단에 화면 제목과 주요 동작을 배치합니다.",
  DashboardToolbar: "본문에 적용되는 필터와 상태를 한 영역에 모읍니다.",
} satisfies Record<DashboardPart, string>;
