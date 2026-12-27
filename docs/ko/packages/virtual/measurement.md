---
title: 측정과 위치 유지
description: 실제 크기를 반영하고, 최신 측정만 받아들이며, 기준 항목의 화면 위치를 유지합니다.
---

# 측정과 위치 유지

내용 줄 수, 이미지 비율, 펼침 상태처럼 DOM이 결정하는 크기는 렌더 후에 알 수 있습니다. Sectile의 DOM과 Vue 연결은 `ResizeObserver`로 변화를 모아 한 번에 배치 상태에 반영합니다.

## 처리 순서

1. 현재 viewport의 placement를 렌더링합니다.
2. 렌더된 요소의 크기를 함께 읽습니다.
3. 같은 배치 세대의 측정값을 한 묶음으로 적용합니다.
4. 달라진 구간부터 좌표를 갱신합니다.
5. 다음 화면을 그리기 전에 `scrollDelta`를 적용합니다.

`generation`은 측정이 어느 배치에서 시작됐는지 구분합니다. 현재 배치와 generation이 일치하는 측정만 상태에 반영합니다.

측정한 크기는 요소를 다시 측정할 때까지 그 ID에 남습니다. ID가 가리키는 값이나 크기 정책이 바뀌어도 마찬가지입니다. `createAxisMeasurementResolver()`는 숨긴 패널 안의 행처럼 크기가 없는 요소를 측정값으로 치지 않으므로, 숨겼다가 다시 보여 준 목록은 크기를 그대로 유지합니다. DOM 연결은 surface가 화면에 없는 동안 viewport도 유지합니다. 그래서 닫힌 대화상자 안의 목록은 읽던 위치를 지키고, 그동안 부른 `scrollTo()`는 목록이 다시 보일 때 적용됩니다. 소유자가 다른 상태를 넣어도 observer가 이미 알렸지만 배치가 아직 읽지 않은 크기는 버리지 않습니다.

크기는 transform을 뺀 배치 크기입니다. 커지면서 열리는 대화상자는 잠깐 행을 작게 보여 주고, `getBoundingClientRect()`는 그 작아진 크기를 알려 줍니다. `measure`를 직접 만드는 애플리케이션은 `createAxisMeasurementResolver()`처럼 `readLayoutSize(element, entry)`로 요소를 읽습니다.

## anchor와 `scrollDelta`

anchor는 viewport 안에서 기준이 되는 안정적인 ID와 상대 위치입니다. 목록 앞쪽의 행 높이가 바뀌거나 항목이 추가되면 같은 ID의 이전 좌표와 새 좌표를 비교합니다. 그 차이가 `scrollDelta`이며 DOM 연결이 실제 스크롤 값에 적용합니다.

Vue의 `VirtualList`, `VirtualGrid`, `VirtualMasonry`, `VirtualSpatial`은 이 흐름을 포함합니다. 낮은 수준 API에서는 `measure()`와 반환된 상태와 `scrollDelta`를 같은 화면 갱신 안에서 처리합니다.

연이어 패치를 적용하는 낮은 수준 호출자는 결과에 `anchor`가 있으면 다음 호출의 기준으로 넘겨야 합니다. 패치가 anchor를 대신한 항목으로 바꾸면 `scrollDelta`는 그 항목을 기준으로 잰 값이고, 결과의 `anchor`가 그 항목(`id`와 viewport 안의 자기 위치)입니다. `anchor`가 없으면 넘겨 준 anchor가 그대로 남은 것이고, `null`은 대체된 자리의 물리적으로 위쪽에 살아남은 항목이 없거나(아래쪽 항목은 남아 있을 수 있습니다) anchor가 이전 배치에 없었다는 뜻이며, 어느 쪽이든 보정할 기준이 없습니다. viewport가 움직이거나 화면 갱신이 끝날 때까지는 다음 패치에도 `null`을 그대로 넘기세요. 배치에 anchor를 다시 물으면 앞선 패치가 기준으로 삼지 않은 항목이 골라져, 같은 변경이 한 번의 전체 교체와 다른 위치에서 끝날 수 있습니다. DOM 연결은 한 프레임의 패치에 대해 이를 직접 처리합니다.
