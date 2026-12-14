---
title: 선형 목록
description: 높이가 서로 다른 긴 목록을 측정하고 collection 변경 뒤에도 읽던 위치를 유지합니다.
---

# 선형 목록

피드, 메시지, 검색 결과처럼 한 방향으로 이어지는 화면에는 선형 배치를 사용합니다. 세로와 가로 방향, item 간격, 서로 다른 크기, ID 기준 이동을 지원합니다. placement의 cross extent도 CSS 보정값이 아니라 실제 virtual surface의 유효 크기를 사용합니다.

Vue와 DOM 환경에서는 mount된 요소를 측정해 extent를 보정할 수 있고, Core와 Terminal에서는 같은 layout state를 직접 조회합니다.

## 크기 정책 선택

| 알고 있는 값 | Vue `sizePolicy` | 처리 방식 |
| --- | --- | --- |
| 모든 item이 같은 정확한 크기 | `{ kind: 'fixed', extent }` | main axis DOM 측정을 생략 |
| 사용할 만한 초기 예상값 | `{ kind: 'estimated', estimate }` | 예상값으로 시작하고 mount된 item을 실제 크기로 보정 |
| DOM 표본으로 초기 예상값부터 정해야 함 | `{ kind: 'measured' }` | 렌더된 item으로 bootstrap한 뒤 mount된 변화도 계속 측정 |

낮은 수준 DOM 연결에서는 `createAxisMeasurementResolver('vertical')` 또는 `'horizontal'`을 `createVirtualizer`에 전달합니다. Core에서는 exact, estimated, unknown extent로 같은 상태를 표현합니다.

## 항목 변경

배열에 항목을 넣거나 삭제하거나 옮길 때 안정적인 ID를 유지합니다. Sectile은 남아 있는 ID의 측정값을 이어 쓰고, viewport 앞쪽에서 생긴 변화만큼 anchor 위치를 보정합니다. anchor 자체가 다른 항목으로 바뀌는 경우, 예를 들어 자리 표시 범위를 불러온 블록이 대신하는 경우에는 viewport가 바뀐 자리 바로 위에 있는 남은 항목(역방향 흐름에서는 인덱스가 큰 쪽)에서 떨어진 거리를 유지하고, 새 항목이 더한 크기만큼 움직이지 않습니다. 바뀐 자리 위에 남은 항목이 없는 목록의 물리적인 위쪽 끝에서는 보정하지 않습니다.

이 규칙에는 두 가지 한계가 있습니다. 레이아웃은 불투명한 ID만 보기 때문입니다. viewport가 자리 표시 범위 안에 있고, 도착한 블록이 그 범위에서 viewport 위쪽 부분을 대신하는 경우에는 그 범위가 anchor입니다. 그 위에 남은 항목은 움직이지 않고, 목록 맨 위의 범위라면 남은 항목이 없으므로 어느 쪽이든 보정은 0입니다. viewport가 스크롤 위치를 유지한 채, 화면의 행이 새 항목의 크기 합에서 범위가 가졌던 크기를 뺀 만큼 밀립니다. 자리 표시 범위가 viewport 위에 통째로 있는 경우는 해당하지 않습니다. 이때 anchor는 화면에 있는 행이고 그 행이 남으므로 평소처럼 보정합니다. 같은 splice에서 위쪽에 남은 항목과 anchor 사이의 항목이 함께 삭제되는 경우도, 바뀐 자리와 구분할 수 없어 보정하지 않습니다. anchor만 단순히 삭제하는 경우에는 그 뒤 항목이 제자리에 남는 기존 동작을 유지합니다.

원하는 item으로 이동할 때는 Vue의 `scrollToID()`, DOM 연결의 `scrollTo()`, Core의 `linearScrollTarget()`을 사용합니다.
