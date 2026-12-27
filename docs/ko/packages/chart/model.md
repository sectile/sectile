---
title: Chart 데이터와 스케일
description: 앱의 데이터 필드를 차트 축에 연결하고, 알맞은 스케일을 고르며, 데이터를 안전하게 갱신합니다.
---

# 데이터와 스케일

차트 정의에는 어떤 데이터를 그리고 각 축에서 어떤 필드를 읽을지 적습니다. 다음 예제는 `date`와 `amount` 필드로 주간 매출을 그립니다.

```ts
import type { ChartDefinition } from '@sectile/chart/definition'

const revenue = [
  { id: 271, date: new Date('2026-07-06'), amount: 128_000 },
  { id: 272, date: new Date('2026-07-13'), amount: 142_000 },
  { id: 273, date: new Date('2026-07-20'), amount: 137_000 },
]

const definition = {
  coordinate: { kind: 'cartesian', axes: [
    { id: 'date', orientation: 'x', scale: 'temporal', field: 'date', label: '주' },
    { id: 'amount', orientation: 'y', scale: 'linear', field: 'amount', label: '매출' },
  ] },
  layers: [{
    kind: 'line', id: 'weekly-revenue', data: revenue,
    xAxis: 'date', yAxis: 'amount', label: '매출',
  }],
} satisfies ChartDefinition<(typeof revenue)[number]>
```

`field`에는 각 데이터 객체의 속성 이름을 적습니다. 선 레이어는 자신이 쓸 두 축을 ID로 가리킵니다. 시간 축에는 유효한 `Date`나, `Date`가 담을 수 있는 범위의 밀리초 숫자를 전달하세요. 날짜 문자열은 앱에서 먼저 변환해야 시간대 처리 방식을 분명하게 유지할 수 있습니다.

## 각 데이터에 안정적인 ID 붙이기

툴팁이나 상세 패널이 표시할 값은 `@sectile/chart/model`의 `getChartDatumInfo(controller.getModel(), id)`로 읽으세요. 해당 데이터의 레이어 ID, 레이어 종류, 정규화한 원본 값을 돌려줍니다. 그 ID에 대한 정의 데이터가 없으면 `null`을 반환합니다. 시간 값은 에포크 밀리초이고, 막대 값은 원래 부호를 유지합니다.

같은 범주 축과 값 축을 쓰는 막대를 쌓으려면 각 레이어에 `placement: { stack: 'total' }`을 지정하세요. Vue에서는 `ChartBar`에 `:placement="{ stack: 'total' }"`을 전달합니다. 같은 범주의 양수와 음수는 0에서 서로 반대 방향으로 쌓이고, 각 레이어는 범주당 하나의 막대를 넣을 수 있습니다.

범주 안에서 레이어마다 자리를 나누려면 `placement: 'grouped'`를 지정하세요. 같은 축을 쓰는 누적 막대는 그룹 막대 사이에서 한 자리만 차지합니다. 레이어를 선언한 순서대로 자리를 정하므로 해당 범주에 값이 빠져도 다른 막대의 자리는 그대로입니다. Vue에서는 `placement="grouped"`를 사용하세요.

같은 X축에 단위가 다른 계열을 그릴 때는 보조 Y축에 `side: 'right'`를 지정하세요. 각 레이어의 `yAxis`에는 해당 값 축의 ID를 연결합니다. Vue에서는 `ChartYAxis`의 `side="right"`를 사용합니다. 플롯 여백을 지정하지 않으면 오른쪽 축을 위해 48 CSS 픽셀을 확보합니다.

타임라인은 시간 X축과 범주 Y축을 연결한 `interval` 레이어로 그립니다. 데이터에는 `id`, `start`, `end`, `lane`을 넣거나 `getStart`, `getEnd`, `getLane`을 전달하세요. 시작과 끝이 같은 이벤트는 1픽셀 너비의 이정표로 그립니다. Vue에서는 `ChartInterval`을 사용합니다.

잔액의 증감을 보려면 `waterfall` 레이어나 Vue의 `ChartWaterfall`을 쓰세요. `openingValue`를 지정하고 행을 범주 순서대로 나열합니다. `change` 행에는 부호가 있는 `delta`를 넣고, `subtotal`과 `total` 행은 그 시점의 잔액을 0부터 그립니다. 중간 범주로 이동해도 앞선 행의 증감이 잔액에 반영됩니다.

Y 값이 명시적으로 `null`인 곳에서 선을 끊으려면 `missing: 'break'`를 지정하세요. Vue에서는 `ChartLine`에 `missing="break"`를 전달합니다. 이 행들도 X 순서에 맞춰 넣으세요. X 값은 축 범위에 반영되며, 선과 키보드 이동은 값이 있는 관측값을 사용합니다.

다음 X 위치까지 앞선 값을 유지하려면 `interpolation: 'step-after'`를 지정하세요. Vue에서는 `interpolation="step-after"`를 쓸 수 있습니다. 결측 구간에서 선을 끊는 옵션과 함께 사용할 수 있으며, 보이는 계단선이 대표 항목 한도를 넘으면 투영 오류가 반환됩니다.

연속 또는 시간 X축과 선형 Y축 사이의 범위는 `band` 레이어로 표시합니다. 각 관측값에 `lower`와 `upper`를 지정하며, 한쪽 값이 `null`인 곳에서 밴드가 끊어집니다. Vue에서는 `ChartBand`로 선언하고, 선택한 관측값의 상한과 하한은 `getChartDatumInfo`로 읽을 수 있습니다.

로그 축의 눈금은 10의 거듭제곱입니다. 보이는 범위에 거듭제곱이 둘도 없으면 각 거듭제곱의 2배와 5배도 눈금으로 쓰고, 더 좁은 범위에서는 딱 떨어지는 값을 씁니다. 이런 축에 놓인 히트맵 셀은 축에 그려지는 거리의 가운데에서 만납니다.

미리 계산한 다섯 수치로 상자수염 그림을 그리려면 `box` 레이어나 Vue의 `ChartBoxPlot`을 쓰세요. 각 행의 `summary`는 `[lowerWhisker, q1, median, q3, upperWhisker]` 순서입니다. 상자, 중앙값, 수염은 같은 ID를 쓰고, 이상치는 같은 축에 별도 ID로 산점도를 추가해 표시합니다.

산점도에서 값의 크기를 원의 넓이로 표현하려면 `size`에 `getValue`를 지정하세요. `maximumRadius`의 기본값은 24 CSS 픽셀이며 `domainMaximum`도 지정할 수 있습니다. 반지름에는 정규화한 값의 제곱근을 적용합니다. 최대값을 넘는 값은 최대 반지름으로 그리며, 0인 값은 원을 그리지 않습니다.

화면에 그리는 데이터마다 문자열 또는 안전한 정수 ID가 필요합니다. 객체에 `id` 필드가 있으면 Sectile이 자동으로 사용합니다. 같은 실제 항목을 나타내는 동안 ID를 바꾸지 않으면 데이터를 새로 받아도 선택과 가리키기 상태를 유지할 수 있습니다.

필요한 값이 객체 안쪽에 있거나 계산해야 할 때만 `getID`, `getX`, `getY` 같은 함수를 전달합니다.

```ts
const layer = {
  kind: 'scatter',
  id: 'service-health',
  data: services,
  getID: service => service.key,
  getX: service => service.deployments.last30Days,
  getY: service => service.slo.successRate,
  xAxis: 'deployments',
  yAxis: 'stability',
} as const
```

축 ID는 차트 안에서 겹치면 안 됩니다. 레이어 ID와 데이터 ID도 차트의 모든 레이어를 통틀어 고유해야 합니다.

파이와 도넛에서는 `id`, `value`, `label` 필드가 있는 데이터를 바로 쓸 수 있습니다. 속성 이름이 다르면 `valueField`와 `labelField`로 연결하세요.

## 전체에서 각 부분의 비중 비교하기

각 조각의 크기 자체를 비교하는 일이 중심이라면 파이 차트를 사용합니다. 다음 분기 예산 예제는 네 부문의 비중을 하나의 전체 안에서 보여 줍니다.

같은 비중 비교에서 가운데를 비워 외곽 구간을 더 분명하게 보여 주려면 도넛을 사용할 수 있습니다. 방사형 데이터에는 축이 없으므로 이동과 확대 기능을 붙이지 않고, 각 구간을 가리키거나 선택해 값을 확인하는 데 집중합니다.

## 계층 구조, 흐름, 레이더 그리기

트리맵과 선버스트는 같은 가중치 트리를 사용합니다. `@sectile/chart/hierarchy`를 가져오고 말단 노드마다 가중치를 지정하세요. 기본 트리맵은 계층을 중첩 사각형으로, `layout: 'sunburst'`는 깊이별 고리로 표시합니다. `setRoot(id)`로 하위 트리를 열고 `getPath(id)`로 경로에 있는 ID를 확인할 수 있습니다.

```ts
import { createChartHierarchyController } from '@sectile/chart/hierarchy'

const hierarchy = createChartHierarchyController({
  layout: 'sunburst',
  nodes: [
    { id: 'budget', parentID: null },
    { id: 'research', parentID: 'budget', weight: 45 },
    { id: 'operations', parentID: 'budget', weight: 55 },
  ],
})
```

Sankey는 `@sectile/chart/flow`에서 만듭니다. `stages`는 화면에 배치할 순서로 선언하고 각 단계에 `nodes`를 지정하세요. 링크마다 고유 ID, 출발 노드 `source`, 이후 단계에 있는 도착 노드 `target`, 가중치 `weight`를 전달합니다. `getDatum(id)`는 링크의 양 끝이나 노드에 드나드는 합계를 반환합니다.

같은 척도로 여러 지표를 비교할 때는 `@sectile/chart/radar`를 사용합니다. 레이블이 있는 축과 공통 `domain`을 지정하고, 시리즈마다 모든 축의 관측값을 `values`에 넣으세요. 관측값에는 고유 `id`, 축 ID인 `spokeID`, 숫자 `value`가 필요합니다. `fill: true`로 시리즈 내부를 채울 수 있습니다.

세 팩터리가 반환하는 `controller`는 `createDOMChart`나 Vue의 `createChartComponents`에 전달할 수 있습니다. 접근성 레이블을 지정할 때는 `getDatum(id)?.label`을 `getAccessibleDatumLabel`에서 반환하세요. 원본 데이터 갱신은 각 팩터리의 `replace`로 처리합니다.

## 필드에 맞는 스케일 고르기

| 스케일 | 받을 수 있는 값 | 알맞은 데이터 |
| --- | --- | --- |
| `linear` | 유한한 숫자 | 금액, 개수, 비율 등 일반적인 숫자 범위 |
| `logarithmic` | 0보다 큰 유한한 숫자 | 자릿수 차이가 큰 양수 값 |
| `temporal` | `Date` 또는 밀리초 숫자 | 날짜와 시간 |
| `categorical` | 문자열 또는 숫자 | 정해진 순서의 이름 있는 항목 |

시간 축은 실제 시간 간격만큼 자리를 둡니다. 거래일에만 값이 있는 가격 데이터라면 주말마다 빈자리가 생깁니다. 모든 시점에 같은 폭을 주려면 범주 축에 `categories: 'temporal'`을 지정하세요. 이 축은 `Date`나 밀리초 숫자를 받아 시간순으로 놓고, 눈금을 날짜로 표시합니다. 표시 구간이 앞으로 나아가도 눈금은 같은 날짜에 머무릅니다. `candlestick` 레이어는 두 축을 모두 받으며 몸통의 폭은 모두 같습니다. Vue에서는 `ChartXAxis`에 `scale="categorical" categories="temporal"`을 지정합니다.

기본값에서는 데이터의 최솟값과 최댓값으로 축의 표시 범위를 정합니다. 이 범위를 축 도메인이라고 합니다. 막대 차트의 값 축에는 0도 포함됩니다. 여러 차트를 같은 기준으로 비교해야 한다면 표시 범위를 직접 지정하세요.

## 데이터가 바뀌면 배열 교체하기

Sectile은 데이터 객체의 모든 속성을 계속 감시하지 않고 배열 참조가 바뀌었는지 확인합니다. 요청이나 구독으로 새 값을 받으면 배열을 통째로 교체하세요.

```ts
revenue.value = response.points
```

Vue에서는 큰 데이터 배열을 `shallowRef`에 두는 편이 알맞습니다. 레이어가 여러 개라면 데이터가 바뀌지 않은 레이어의 배열은 같은 참조로 유지하세요.

Vue를 쓰지 않는다면 레이어의 데이터를 바꾼 뒤 `controller.replaceDefinition(nextDefinition)`을 호출합니다. 이 메서드는 결과 객체를 반환하므로 새 데이터가 잘못됐을 때 기존 차트를 그대로 유지할 수 있습니다.

앱이 선택, 커서, 표시 범위도 관리한다면 지금 값을 데이터와 함께 전달하세요. 예를 들어 `controller.replaceDefinition(nextDefinition, { controlled: { selection, view } })`처럼 씁니다. 사라진 데이터를 가리키는 값은 남아 있는 것만 남기므로 데이터 갱신을 막지 않습니다. 범주 축은 범주가 모두 사라졌다가 나중에 다시 생겨도 됩니다.

`createChartController`나 `createChartDefinition`에 지정한 한도는 차트에 남습니다. `replaceChartDefinition`도 같은 한도를 씁니다.

`ChartModel`과 `ChartPatch`는 데이터 원본이 이미 차트용 증분 작업을 만드는 경우를 위한 고급 API입니다. 대부분의 앱은 축 범위까지 다시 계산해 주는 정의 방식을 쓰면 됩니다.

`controller.applyPatch()`는 `model`을 넘겨 만든 컨트롤러에서만 사용할 수 있습니다. `definition`을 소유하는 컨트롤러는 저수준 패치를 거부합니다. 이런 컨트롤러의 데이터는 `replaceDefinition()`으로 갱신해야 축, 해석된 레이어, 진단 정보, 투영 상태가 같은 세대로 함께 다시 계산됩니다.

## 잘못된 데이터 처리하기

Sectile은 중복 ID, 맞지 않는 축, 잘못된 날짜, 유한하지 않은 숫자, 설정한 한도를 넘는 데이터를 거부합니다. 데이터 교체에 실패하면 현재 차트는 바뀌지 않습니다.

잘못된 입력을 개발 중 오류로 처리해도 되는 곳에서는 `createChartController`를 쓰세요. 네트워크나 사용자 입력에서 온 데이터를 다룰 때는 `tryCreateChartController` 또는 `replaceDefinition`의 결과를 확인해 앱의 오류 화면으로 연결하세요.
