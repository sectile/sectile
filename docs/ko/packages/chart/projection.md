---
title: Chart 그리기와 위치 찾기
description: 차트를 그릴 수 있는 도형으로 바꾸고 포인터 아래의 값을 찾습니다.
---

# 그리기와 위치 찾기

DOM과 Vue 연동 기능은 그리기 과정을 자동으로 처리합니다. 이 문서의 API는 사용자 정의 렌더러를 만들거나, 차트를 이미지로 내보내거나, 툴팁과 주석의 위치를 직접 정할 때만 필요합니다.

## 현재 화면에 필요한 도형 만들기

프로젝션은 주어진 너비와 높이에 그릴 도형을 담은 읽기 전용 결과입니다. 프로젝션을 만드는 것만으로 화면에 그려지지는 않습니다.

```ts
import { createChartController } from '@sectile/chart/controller'

const controller = createChartController({ definition })
const projection = controller.project({
  viewport: { width: 960, height: 540, devicePixelRatio: 2 },
  maximumRepresentatives: 50_000,
})

if (!projection.ok) {
  showChartError(projection.error)
} else {
  drawBatches(projection.value.batches)
}
```

성공하면 점, 선, 사각형, 셀, 원호 묶음을 받을 수 있습니다. `maximumRepresentatives`는 결과에 포함할 그리기 항목 수를 제한합니다. 예상보다 큰 데이터가 들어와 한 프레임의 작업량이 끝없이 늘어나는 일을 막는 한도입니다.

Sectile은 이 한도에 맞추려고 데이터 표시를 몰래 버리지 않습니다. 선 차트는 화면에 보이는 높고 낮은 값을 보존하면서 점 수를 줄일 수 있습니다. 밀도 산점도와 집계 히트맵은 여러 데이터를 요약한 셀을 반환합니다. 다른 기본 모드는 보이는 표시를 모두 담을 수 없으면 오류를 반환합니다. 한도를 정하기 전에 [대규모 데이터](./performance.md)를 읽어 보세요.

## 포인터 아래의 값 찾기

```ts
import { hitTestChartProjection } from '@sectile/chart/query'

const [hit] = hitTestChartProjection(projection.value, {
  x: pointerX,
  y: pointerY,
  radius: 8,
  maximumHits: 1,
})

if (hit?.kind === 'datum') {
  showDatumTooltip(hit.id)
} else if (hit?.kind === 'aggregate') {
  showAggregateTooltip({
    count: hit.representative.count,
    bounds: hit.representative.bounds,
    reduction: hit.representative.reduction,
  })
}
```

일반 데이터 표시를 찾으면 원본 데이터의 ID를 받습니다. 요약 셀은 여러 데이터를 나타내므로 임의의 ID 대신 개수, 원본 값 범위, 계산 방법을 돌려줍니다. 툴팁에서도 이 차이를 드러내세요.

결과는 가까운 순서로 정렬되며 거리가 같으면 뒤에 그린 레이어가 먼저 옵니다. 버블처럼 서로를 덮는 표시로 된 레이어에서는 나중에 그린 표시가 먼저입니다. 한 번에 최대 256개를 반환합니다.

여러 종류의 표시를 섞은 차트에서는 포인터에서 8픽셀 안에 있는 점이나 밀도 셀을 먼저 찾습니다. 없으면 막대, 조각, 셀의 넓이로 판단하고, 그다음에 선에서 가장 가까운 관측값을 찾습니다. 선과 일반 막대는 `radius`와 상관없이 자신이 맡은 열 전체에서 찾을 수 있습니다. 값이 0인 조각은 찾지 않습니다.

열을 따라가는 툴팁에는 `queryChartColumn(projection.value, { x, y, previousLayerIndex })`를 쓰세요. X가 가장 가까운 선의 관측값을 고른 뒤 포인터에 가까운 계열을 고릅니다. 결측 구간 사이에 홀로 있는 관측값도 찾습니다.

첫 위치 찾기 때는 빠른 검색에 쓸 자료 구조도 함께 준비합니다. 첫 가리키기부터 준비 지연이 없어야 한다면 프로젝션 성공 뒤 `prepareChartProjectionQueries(projection.value)`을 호출하세요.

## 막대 둘레에 여백 두기

막대는 범주 자리를 가득 채웁니다. 더 좁게 그리려면 막대 레이어에 `body`를 지정하세요. `ratio`는 자리에서 차지할 비율, `maximum`은 CSS 픽셀로 적는 최대 너비, `gap`은 이웃한 그룹 막대 사이의 간격입니다. 투영한 사각형, 화면의 그림, 가리킬 수 있는 영역이 모두 이 값을 따릅니다. Vue에서는 `ChartBar`에 `:body="{ ratio: 0.8, maximum: 32 }"`를 전달합니다.

## 서로 구별되는 축 텍스트 쓰기

`@sectile/chart/layout`의 `chartTickPrecision(axis, ticks)`는 이웃한 두 눈금이 같은 글자로 보이지 않으려면 값을 얼마나 자세히 써야 하는지 알려 줍니다. 숫자 축에서는 소수 자릿수와 눈금 사이의 간격을, 시간 축에서는 날짜를 함께 써야 하는지와 눈금마다 달라지는 가장 작은 시각 단위를 돌려줍니다. 이 값을 바탕으로 앱의 `Intl` 포매터로 눈금을 쓰세요. `chartMomentExtent(axis)`는 시간 축이나 시점을 담은 범주 축에서 화면에 보이는 첫 시점과 마지막 시점을 돌려주고, 다른 축에서는 `null`을 돌려줍니다. 축의 값이 날짜인지 확인할 때도 쓸 수 있습니다.

## 기준선과 구간 그리기

기준선이나 배포 구간은 현재 투영의 `layout`을 써서 그릴 수 있습니다. ID로 축을 찾고 화면에 보이는 `axis.domain`을 확인한 뒤 `scale.normalize`를 호출하세요. 숫자 축은 목표값의 Y 위치를, 시간 축은 에포크 밀리초로 전달한 시작과 끝의 X 위치를 CSS 픽셀로 돌려줍니다.

배포 구간은 보이는 시간 범위와 겹치는 부분만 `layout.plot.height` 전체에 그립니다. 보이는 범위와 겹치지 않거나 목표값이 축 범위 밖에 있으면 해당 표시를 생략하세요. 이동과 확대 뒤에는 새 투영에서 위치를 계산하고, 목표값과 배포 날짜를 텍스트로도 제공합니다.

[SVG 기준선과 구간 예제](/vue/chart/projected-svg)에서 수요일을 중심으로 확대하면 배포 구간의 일부가 보입니다. 이전 날짜로 이동하면 배포 구간이 화면 밖으로 나갑니다.

## 두 투영 사이의 프레임 그리기

`createDOMChart`에 [`motion`](./dom.md#바뀐-자리로-표시-옮기기)을 전달하면 움직임을 대신 재생합니다. 직접 만든 화면에서는 플래너에 한 투영에서 다음 투영으로 가는 방법을 물어보세요. 플래너는 시계나 프레임을 갖지 않습니다. 시각을 전달하고 돌려받은 프레임을 그리면 됩니다.

```ts
import { createChartMotionPlanner, type ChartMotion } from '@sectile/chart/motion'

const plan = createChartMotionPlanner({
  duration: kind => kind === 'categories' ? 320 : 220,
})
let motion: ChartMotion | null = null
let frame = 0

function show(previous, next) {
  motion = plan(previous, next, { now: performance.now(), running: motion })
  cancelAnimationFrame(frame)
  if (motion) frame = requestAnimationFrame(draw)
  else drawFrame(next)
}

function draw() {
  const now = performance.now()
  if (now >= motion.end) return drawFrame(motion.target)
  drawFrame(motion.at(now))
  frame = requestAnimationFrame(draw)
}
```

`null`은 새 모습을 바로 그리라는 뜻입니다. 차트의 크기가 달라졌거나 재생 시간이 0일 때, 그리고 사용자가 아직 표시 범위를 움직이고 있어 `view: 'moving'`을 전달했을 때 `null`을 받습니다. 사용자가 손을 떼면 `view: 'settled'`를 전달하세요. 바뀐 것이 없으면 재생 중인 움직임을 그대로 돌려주므로 포인터 때문에 다시 그려도 처음부터 시작하지 않습니다. 동작 줄이기를 켠 사용자에게는 플래너를 쓰지 마세요.

프레임은 투영과 같은 필드를 가지며, 얼마나 왔는지를 `progress`로 알려 줍니다. `batches`를 순서대로 그리면서 색에 `batchOpacity`와 표시마다 정해진 `markOpacity`를 곱하고, 그림을 플롯 안으로 자르세요. 축 눈금에는 `opacity`가 있을 수 있고, 없어지는 눈금에는 `leaving`이 있습니다. 지금 데이터에는 그 값의 이름이 없을 수 있으므로 이전에 쓰던 이름표를 그대로 두세요. `@sectile/chart/frame`의 `getChartFrameDatumID`, `getChartFrameLayerID`, `getChartFrameDefinition`은 사라지는 중인 표시까지 포함해 표시의 데이터, 레이어, 정의를 알려 줍니다. 폭포 차트의 역할처럼 표시의 의미는 이 정의에서 읽으세요.

이름표와 안내선의 자리도 투영이 아니라 프레임에서 읽으세요. 투영에서 읽으면 도형보다 먼저 도착합니다. 타일, 조각, 마디의 이름은 `batches`에 있는 도형의 자리를 따라갑니다. `radialGuides`의 축과 눈금은 레이더 차트의 선과 함께 돌고, 새로 생기거나 없어지는 축에는 `opacity`가 있습니다. 새 조각이나 트리맵 타일은 이웃 사이에서 열리고, 없어지는 것은 그 자리에서 닫힙니다. 타일 묶음의 `holders`는 각 타일을 감싸는 타일을 알려 줍니다.

캔들의 방향이 바뀌면 몸통이 시가까지 줄었다가 반대쪽으로 자랍니다. 막대는 0에서, 폭포 차트의 막대는 시작 잔액에서 같은 방식으로 움직입니다. 그동안 `turning`이 표시 번호별로 지금 오르는 방향인지 알려 주므로 색을 정할 때 쓰세요.

히트맵 칸의 색을 값으로 정한다면 가장 옅은 색과 가장 짙은 색이 나타내는 값을 `getChartFrameValueRange`로 받으세요. 이 범위는 이전 투영의 범위에서 다음 투영의 범위로 조금씩 옮겨 가므로, 가장 큰 값이 빠져도 나머지 칸의 색이 한꺼번에 바뀌지 않습니다.

한 움직임의 모든 프레임은 같은 배열에 다시 씁니다. 다음 프레임을 요청하기 전에 지금 프레임을 그리세요. 위치 찾기와 설명에는 프레임이 아니라 투영을 쓰세요.

## 필요할 때만 사용자 정의 렌더러 만들기

기본 데이터 표시 모양으로 부족하거나 다른 그래픽 API가 필요하면 공개 `ChartRenderer` 인터페이스를 구현합니다. 공개된 도형 묶음과 변경 번호만 읽어야 다음 버전에서도 호환성을 유지할 수 있습니다. 일반적인 축, 범례, 접근 가능한 상호작용, Canvas 그리기에는 [DOM 렌더링](./dom.md)이나 [Vue 차트](./vue.md)를 사용하세요.
