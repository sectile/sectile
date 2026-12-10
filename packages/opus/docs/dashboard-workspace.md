# Dashboard와 Workspace

Dashboard는 전체 탐색과 목록을, Workspace는 작업 영역과 편집 도구를 배치한다.

| 영역 | Connextable UI | 사용하는 서비스 |
| --- | --- | --- |
| Dashboard | 탐색, 헤더, 본문, 상세 영역의 배치와 반응형 탐색 | 프로젝트 목록, 검색과 정렬, 즐겨찾기와 보관, 프로젝트 생성과 권한 |
| Workspace | 도구 레일, 작업 영역, 속성 패널, 상태 영역과 스크롤 | 열린 작업 목록, 객체 선택, 편집 도구, 실행 취소, 저장과 내보내기 |
| 속성 | `UIDescriptionList`의 항목과 값 배치, 입력 슬롯 | 값의 단위, 제약, 초기값과 변경 처리 |
| 캔버스 | `UICanvasViewport`의 작업물 배치, 이동, 확대, 맞춤 | 작업물 크기, 좌표 단위, 문서별 뷰 상태, 포인터 허용 정책 |
| 눈금자 | `UIRuler`의 단일 방향 눈금과 캔버스의 두 눈금자 및 격자 | 표시할 좌표, 단위와 간격 |

## 배치 연결

- 바깥 사이드바에는 서비스 전역 탐색을, `UIDashboardPanel`의 `sidebar`에는 페이지 안의 탐색을 둔다.
- `UITabs variant="document"`의 `items`와 `v-model`에 작업 목록과 선택 ID를 연결한다. `#panel`에 편집기를, `#actions`에 새 탭 버튼을 둔다.
- `@reorder`로 받은 ID 순서를 적용한다. `@close`로 받은 작업에는 앱의 저장 및 닫기 정책을 적용한다.
- `UICanvasViewport`에 작업물의 `width`, `height`를 전달하고 슬롯에 콘텐츠를 배치한다. 눈금자가 필요하면 `rulers`에 단위와 방향별 설정을 넣는다. 탭마다 배율과 위치를 유지하려면 문서 상태에 `v-model:view`를 연결한다.

## 컴포넌트 전환

| 표시할 내용 | 사용 방법 |
| --- | --- |
| 한 방향의 눈금 | `<UIRuler :end="100" unit="mm" />` |
| 눈금이 붙은 작업물 | `<UICanvasViewport :width="148" :height="105" :rulers="{ unit: 'mm' }" />` |
| 각도 | `<UIAngleScale :end="180" />` |
| 경로 길이 | `<UIPathScale d="M 0 0 L 100 0" :length="120" unit="mm" />` |
| 3차원 좌표축 | `<UICoordinateAxes :size="{ x: 120, y: 80, z: 60 }" />` |

파일에 뷰 값을 선언할 때는 `CanvasViewportView`를 사용한다. 정적 작업물은 `:interactive="false"`로 표시하고, 눈금만 감출 때는 기존 `rulers` 설정에 `visible: false`를 전달한다.

## 화면에서 확인할 동작

1. `UIDescriptionList`에서 정적 값, 상태 표시, 직접 편집 입력을 같은 행에 배치한다. 좁은 화면에서 값과 입력이 넘치지 않는지 확인한다.
2. `UIWorkspace`의 기본 구성은 왼쪽 도구 레일, 가운데 작업 영역, 오른쪽 속성 패널이다. 좁은 화면에서는 도구를 가로로 배치하고 속성 패널을 본문 아래에서 읽는다. 예제에서 패널 토글, 배율 조정, 눈금 정렬, 객체 선택과 속성 편집을 확인한다.
3. `UIDashboard`의 inset 레이아웃으로 프로젝트 검색, 정렬, 보기 전환, 생성과 작업공간 진입 및 복귀를 확인한다. 기존 문서 탐색에도 Dashboard를 사용하므로 모바일 탐색과 본문 접근을 함께 확인한다.
