# 선택적 Tabular 가상화

Tabular는 기본적으로 가상화하지 않습니다. 모든 행이나 열을 그리는 일이 병목이 될 만큼 표나 그리드가 클 때만 `@sectile/virtual`을 설치합니다. `@sectile/tabular`, `@sectile/dom/tabular`, `@sectile/vue`의 기본 진입점은 Virtual을 불러오지 않으므로 windowing은 선택적 peer를 통한 명시적인 opt-in으로 남습니다.

```sh
pnpm add @sectile/vue @sectile/tabular @sectile/virtual vue
```

## 무엇을 배치하는가

`@sectile/tabular/virtual`의 adapter는 projection의 셀이 아니라 entry를 배치합니다.

- 표는 불러온 행, 열린 detail, 아직 불러오지 않은 구간마다 entry를 하나씩 두는 세로 Linear layout 하나입니다.
- 그리드는 그 행 layout에 열(projection 순서의 start, center, end)을 가로 Linear layout으로 더한 것입니다. 셀은 행과 열이 만나는 자리에 놓이므로 메모리는 셀 수가 아니라 불러온 entry와 열 수를 따릅니다. 올려야 할 셀 상한도 없습니다.
- detail 행은 `detail:${parentRowID}` key를 가진 일반적인 가변 높이 행입니다. 부모 행과 함께 스크롤되고 다른 행처럼 측정되며 별도의 layer가 아닙니다.
- window에서 아직 불러오지 않았거나 비운 구간은 `gap:${start}:${count}` key를 가진 entry 하나이고, 높이는 그 구간이 대신하는 행의 합입니다. 전체 개수를 모르는 열린 구간은 정해진 개수의 행으로 계산합니다. 블록이 이어 붙으면 gap이 실제 행으로 바뀌고, 아래 행의 스크롤 위치는 key를 따라갑니다.
- 행의 key는 행 ID입니다. ID가 `detail:`, `gap:`, `row:`로 시작하는 행의 key는 `row:${rowID}`이므로 위의 entry와 섞이지 않습니다. entry의 key는 `getTabularVirtualRowKey(entry)`로 얻고, locator에는 행 ID를 전달합니다.
- 병합한 셀은 트랙 위의 영역 하나이며, 가려진 셀은 렌더링하지 않습니다. 병합한 셀이 window 안으로 이어지면 그 시작 행도 계속 렌더링하고, 블록 높이는 가린 행과 detail의 높이를 합한 값입니다.
- 시작과 끝에 고정한 열은 window에서 제외하지 않습니다. 스크롤 영역 안에서 sticky로 남고 가운데 열만 windowing하며, 렌더링하지 않은 열의 자리는 margin이 대신합니다.

## Vue

`@sectile/vue/virtual/tabular`가 Vue 연결입니다. 표, 그리드, 트리 그리드 진입점이 Virtual 없이 유지되도록 별도의 subpath로 분리했습니다.

```vue
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useDataGrid, createDataGridComponents } from '@sectile/vue/data-grid'
import { useTabularVirtual } from '@sectile/vue/virtual/tabular'

const grid = useDataGrid({ source })
const DataGrid = createDataGridComponents(grid)
const scrollport = useTemplateRef<HTMLElement>('scrollport')
const virtual = useTabularVirtual({ controller: grid, scrollport, rowExtent: 40 })
</script>

<template>
  <div ref="scrollport" style="block-size: 24rem; overflow: auto">
    <DataGrid.Provider>
      <DataGrid.Root :on-command="virtual.onCommand">
        <DataGrid.Header>...</DataGrid.Header>
        <DataGrid.Body :virtual="virtual" v-slot="{ row, columns }">...</DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>
```

`useTabularVirtual`은 projection의 entry를 배치하고, 렌더링된 행을 측정하며, 뷰포트가 닿는 행을 window 접근으로 controller에 요청합니다. Body는 window의 행만 렌더링하고 나머지는 spacer로 채웁니다. 그리드 Body는 시작 고정 열, 화면에 들어온 가운데 열, 끝 고정 열을 렌더링합니다. 행은 key가 projection에 남아 있는 동안 측정한 높이를 유지하므로 측정한 행이 화면 밖으로 나갔다 돌아와도 튀지 않습니다. 헤더 높이는 스크롤 영역의 위쪽 inset, 고정 열 너비는 열 inset으로 쓰여서 이동한 셀이 고정 열 아래에 가리지 않습니다.

### 이동과 유지 규칙

- 키보드 이동의 대상이 projection에는 있지만 mount되지 않았을 때 내보내는 `request-reveal-cell`과 `request-reveal-row` 명령은 `virtual.onCommand`를 root에 전달하면 처리됩니다. 연결은 해당 행과 가운데 열을 window로 스크롤하고, mount된 셀을 등록하면 DOM 포커스가 완료됩니다.
- `virtual.scrollToRow(rowID, alignment)`는 불러온 행을 화면으로 스크롤하고, 불러온 행이었는지를 반환합니다.
- cursor가 있는 행과 편집 중인 행은 뷰포트가 어디에 있든 항상 렌더링합니다. 그래서 포커스는 실제 요소에 남고, 편집 중인 셀은 편집기를 mount한 채 draft를 잃지 않습니다. 편집 중인 행이 window 밖으로 스크롤돼도 편집은 확정되거나 취소되지 않습니다. 편집이 끝나고 cursor가 옮겨간 뒤에야 그 행이 DOM에서 빠집니다.
- 시작 행이 window 위에 있는 병합 셀은 그 시작 행도 렌더링하므로, 병합이 가장자리에서 윗부분을 잃지 않습니다.

### 옵션

| 옵션 | 의미 |
|---|---|
| `controller` | 표, 그리드, 트리 그리드의 controller입니다. |
| `scrollport` | 스크롤하는 요소입니다. sticky 헤더와 본문을 이 안에서 찾습니다. |
| `rowExtent` | 측정하기 전 행의 block size입니다(필수). |
| `detailExtent` | 측정하기 전 열린 detail의 block size입니다. 기본값은 `rowExtent`입니다. |
| `columnExtent` | `size`를 선언하지 않은 열의 inline size입니다. 기본값은 120입니다. |
| `overscan`, `columnOverscan` | 뷰포트 양쪽에 더 렌더링해 두는 행과 가운데 열의 수입니다. |
| `columns` | 가운데 열을 windowing할지 정합니다. 기본값은 true이며 표는 열을 기본 방식으로 배치합니다. |
| `blockSize` | window 요청을 이 행 수 단위로 맞춥니다. controller의 `windowBlockSize`와 같게 둡니다. |

## DOM과 adapter 직접 사용

다른 host를 연결하려면 adapter를 직접 쓰고 그 layout을 `@sectile/dom/virtual`에 전달합니다.

```ts
import {
  createDataGridVirtualAdapter,
  planTabularVirtualAccess,
  planTabularVirtualWindow,
  measureTabularVirtualSpan,
  reconcileDataGridVirtualAdapter,
} from '@sectile/tabular/virtual'

const adapter = createDataGridVirtualAdapter({
  projection: grid.getProjection(),
  rowExtents: { kind: 'entries', row: { kind: 'estimated', value: 40 } },
  columnExtents: { kind: 'uniform', extent: { kind: 'estimated', value: 120 } },
})

adapter.locateRow('user-42')
adapter.locateColumn('name')
adapter.locateCell({ rowID: 'user-42', columnID: 'name' })
```

- `adapter.state.rows`, `adapter.state.columns`와 `adapter.rowStrategy`, `adapter.columnStrategy`가 Virtual host가 쓰는 두 layout입니다. 표 adapter는 행 layout 하나를 `state`와 `strategy`로 제공합니다. 각 layout은 자기 축만 계획하므로 반대 축의 크기에는 상한이 없습니다.
- `reconcile*VirtualAdapter`는 projection이 바뀔 때 측정한 extent를 key로 이어 주고, 적용할 mutation을 반환합니다.
- `planTabularVirtualWindow`는 두 계획과 그 계획이 나온 `layouts`를 받아 렌더링할 행(계획에 든 행, 유지하는 행, 병합 셀의 시작 행)과 가운데 열 주변의 여백으로 바꿉니다. 유지하는 행은 그 행만 렌더링합니다. 표에서는 병합 셀의 시작 행과 그 셀이 닿는 행 사이의 행도 함께 렌더링합니다. `planTabularVirtualAccess`는 그 계획을 window 블록에 맞추고, `measureTabularVirtualSpan`은 병합 셀의 block 크기를 계산합니다.
- `locateCell`은 가려진 셀을 그 셀을 덮는 병합 셀의 위치로 찾고, 행이나 열이 projection에 없으면 null을 반환합니다.

## 비용

layout 메모리는 불러온 entry와 열 수에 비례합니다. 렌더링하는 노드 수는 뷰포트, overscan, 유지하는 행에 비례하며 전체 행 수가 늘어도 늘지 않습니다. window 접근은 `limits.maxRetainedWindowRows`개까지만 행을 보관하고, `@sectile/virtual`은 위에서 설명한 subpath에서만 필요합니다.
