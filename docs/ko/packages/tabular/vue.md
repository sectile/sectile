# Vue에서 Tabular 사용하기

Tabular용 Vue API는 `@sectile/vue/data-table`, `@sectile/vue/data-grid`, `@sectile/vue/data-tree-grid`로 나뉩니다. 이 진입점을 사용할 때는 optional peer dependency인 `@sectile/tabular`를 함께 설치합니다.

```sh
pnpm add @sectile/vue @sectile/tabular vue
```

**코드 → Vue**에서 controller 생성, typed compound component, Provider와 source 연결이 한 파일 안에서 어떻게 이어지는지 확인할 수 있습니다.

## 프로필 선택

- [DataTable](./data-table.md): 정렬, filter, explicit/all-matching 선택, grouped disclosure, native form, edit intent를 실제 디렉터리 예제로 보여줍니다.
- [DataGrid](./data-grid.md): 2차원 이동, 행 선택, 편집, commit/cancel, 복구를 직접 시험할 수 있습니다.
- [DataTreeGrid](./data-tree-grid.md): 계층 disclosure, leaf 선택, 편집, collapse 복구를 직접 시험할 수 있습니다.

각 페이지에는 실행 중인 예제의 전체 source와 기능별 구성 예시가 함께 있습니다.

## Provider와 inject

`setup`에서 controller를 만든 뒤 `createData*Components`를 한 번 호출해 schema type이 결합된 component namespace를 얻습니다. 이 namespace의 Provider는 controller prop 없이 결합된 controller를 하위 트리에 inject합니다.

```vue
<script setup lang="ts">
import {
  useDataGrid,
  createDataGridComponents,
} from '@sectile/vue/data-grid'

const grid = useDataGrid({
  source: (request, { signal }) => resolveUsers(request, signal),
})
const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="사용자">
      <!-- Header, Body, Row, Cell과 control이 여기에서 grid를 inject합니다. -->
    </DataGrid.Root>
  </DataGrid.Provider>

  <button v-if="grid.status.value === 'error-initial'" @click="grid.reload">다시 시도</button>
</template>
```

Provider를 중첩하면 각 part가 가장 가까운 matching Provider를 사용하는 별도 scope가 됩니다. matching Provider 밖에서 part를 사용하면 즉시 실패합니다. Body가 accepted source row를 렌더링하고 slot에 schema type이 보존된 `row`를 노출합니다. 내부 cell과 control은 현재 row ID를 상속하며 현재 projection에 없는 임의의 local ID는 interactive row나 cell로 등록할 수 없습니다.

## 프로필별 공개 API

| 프로필 | 생성과 context | 구조 | 조작과 편집 |
| --- | --- | --- | --- |
| DataTable | `useDataTable`, `createDataTableComponents`, `useDataTableContext` | `DataTable.Caption`, `Header`, `HeaderRow`, `ColumnHeader`, `Body`, `Row`, `Cell` | `SortTrigger`, `FilterControl`, `SelectionControl`, `BulkSelectionControl`, `Disclosure`, `ColumnResizeHandle`, `Editor` |
| DataGrid | `useDataGrid`, `createDataGridComponents`, `useDataGridContext` | `DataGrid.Header`, `HeaderRow`, `ColumnHeader`, `Body`, `Row`, `Cell` | `SortTrigger`, `FilterControl`, `RowSelectionControl`, `BulkSelectionControl`, `ColumnResizeHandle`, `Editor` |
| DataTreeGrid | `useDataTreeGrid`, `createDataTreeGridComponents`, `useDataTreeGridContext` | `DataTreeGrid.Header`, `HeaderRow`, `ColumnHeader`, `Body`, `Row`, `Cell` | `SortTrigger`, `FilterControl`, `RowSelectionControl`, `BulkSelectionControl`, `RowDisclosure`, `ColumnResizeHandle`, `Editor` |

각 프로필 진입점은 자체 part, `Props`, `SlotProps`, controller와 source 계약과 helper를 내보냅니다. Vue package root에서는 이 API를 내보내지 않습니다.

## source 실행과 UI 상태

`useData*`는 source executor 하나를 직접 소유하고 mount 뒤에 시작합니다. 반환된 controller가 reactive `status`(`not-loaded`, `loading-initial`, `refetching`, `ready`, `stale`, `empty-no-data`, `empty-no-matches`, `error-initial`, `error-refetch` 중 하나)와 `error`를 제공하고 교체된 작업을 취소하며 stale 완료를 무시합니다. `timeoutMs`를 주면 끝나지 않은 request를 다시 시도할 수 있는 `TimeoutError`로 실패시킵니다. resolver는 transport만 소유합니다. 자동 `Body`는 행 대신 `#loading`, `#empty="{ status }"`, `#error="{ error, retryable, retry, status }"` slot을 렌더링하고, Root는 `data-state`와 `aria-busy`를 설정하며 `announce`를 받으면 live region을 둡니다. cache와 suspense 화면은 응용 프로그램이 정합니다.

표는 첫 응답을 받아야 열을 압니다. 첫 응답보다 먼저 query나 column state를 정하거나 header를 표시하려면 열을 미리 알려야 합니다. `initialView`는 열과 첫 응답을 함께 전달하므로 source를 읽지 않습니다. `Object.assign(read, { columnSchema })`처럼 source에 `columnSchema: { columns, headers }`를 두면 열만 전달합니다. 표는 그 열로 시작해 `loading-initial`을 표시하고 mount 뒤에 source를 한 번 읽습니다. 이후 응답에서 열이 사라져도 그 열에 걸린 query 규칙은 응용 프로그램이 지울 때까지 남고, 그 열에 새 규칙을 거는 것만 거부합니다.

SSR에서는 resolver를 실행하지 않습니다. hydration은 같은 accepted view에서 시작해야 합니다. `sourceKey`는 semantic source generation을 교체하고 `replaceResolver`는 controller를 바꾸지 않은 채 transport logic만 바꿉니다.

[비동기 source](./data-source.md) 페이지에는 정렬, 검색, 페이지 이동이 실제 resolver request로 전달되는 예제와 loading, stale, error, retry 구성이 있습니다.

## type 추론

source response가 schema의 정본입니다. `useData*`는 `rows[].cells`에서 leaf와 group cell type을 추론하고 `createData*Components(controller)`가 이를 모든 compound part와 Body slot에 결합합니다. `column`에는 object 중첩 path와 배열 index까지 추론됩니다. `cells`에 같은 이름의 평면 key가 있으면 path 탐색보다 우선하므로 기존의 `"profile.name"` 같은 ID도 유지됩니다.

이 schema를 별도의 client `columns` 설정으로 복사하지 않습니다. 고정된 화면은 Compound part를 template에 직접 선언합니다. 서버가 실제로 동적 schema를 반환하는 경우에만 accepted source schema를 template에서 순회합니다.

```ts
const inferred = useDataTable({
  source: async (request) => ({
    ...request,
    viewRevision: 1,
    matchingLeafCount: { kind: 'known', value: 1 },
    visibleRowCount: { kind: 'known', value: 1 },
    rows: [{
      kind: 'leaf',
      id: 'user-1',
      cells: { profile: { name: 'Ada' }, items: [{ price: 10 }] },
    }],
    columnSchema: {
      revision: request.columnSchemaRevision,
      columns: [{ id: 'profile.name' }, { id: 'items[0].price' }],
      headers: [],
    },
    removedRowIDs: [],
  }),
})
const InferredTable = createDataTableComponents(inferred)
// profile.name, items[0].price를 column으로 사용할 수 있습니다.
```

```vue
<InferredTable.Body v-slot="{ row }">
  <InferredTable.Cell column="profile.name">{{ row.cells.profile.name }}</InferredTable.Cell>
  <InferredTable.Cell column="items[0].price">{{ row.cells.items[0]?.price }}</InferredTable.Cell>
</InferredTable.Body>
```

bound namespace 밖의 broad component를 별도로 유지하지 않습니다. controller마다 만든 namespace가 schema type과 Provider scope의 단일 공개 component API입니다.

## controlled state

각 slice는 `ref`를 전달하면 controlled, `default*`를 전달하면 uncontrolled입니다. controlled callback은 변경 제안이며 ref를 실제로 갱신해야 새 request가 시작됩니다.

```ts
const query = ref(createTabularQuery())
const selection = ref<DataTableRowSelection>({ kind: 'explicit-rows', rowIDs: [] })

const table = useDataTable({
  source: resolveUsers,
  query,
  onQueryChange: (next) => { query.value = next },
  rowSelection: selection,
  onRowSelectionChange: (next) => { selection.value = next },
  defaultColumnState: {
    order: ['name'],
    hidden: [], pinnedStart: ['name'], pinnedEnd: [],
  },
})
```

## slot으로 상태 표현

Root/Provider/part slot은 source와 interaction state를 함께 제공합니다. 별도 composable을 호출하지 않고 loading, stale, selection, cursor, edit mode를 가까운 template에서 표현할 수 있습니다.

```vue
<DataGrid.Root v-slot="{ acceptedViewState, requestState, cursor, editState }">
  <p v-if="requestState.kind === 'pending'" aria-live="polite">업데이트 중…</p>
  <p v-if="acceptedViewState.kind === 'stale'">이전 결과를 표시하고 있습니다.</p>
  <span>현재 셀: {{ cursor.current?.rowID }} / {{ cursor.current?.columnID }}</span>
  <span>모드: {{ editState.kind }}</span>
</DataGrid.Root>
```

`useData*Context()`는 같은 값을 script에서 읽어야 하는 하위 component에 사용합니다. matching Provider 밖에서 호출하면 즉시 실패합니다.

## 원격 그룹의 행 선택

`BulkSelectionControl`의 `target`을 `{ kind: 'group-leaves', groupID }`로 설정하고 `groupSelection`을 전달합니다. 집계가 준비되기 전에는 `null`을 전달합니다. 집계에는 `totalLeafCount`, `selectedLeafCount`와 `groupID`, `sourceGeneration`, `matchRevision`, `rowSelectionRevision`, `membershipRevision`을 담은 `scope`가 필요합니다. 페이지가 다르거나 접혀서 보이지 않는 경우에도 선택 가능한 하위 행을 중복 없이 셉니다. 선택된 행 수는 컨트롤러가 확정한 `rowSelection`을 기준으로 계산합니다.

1. 어댑터가 그룹 구성 버전을 알게 되면 현재 소스와 쿼리에 대해 `sync-group-membership-revision`을 전달합니다. 집계의 `scope`는 확정된 컨트롤러 상태와 실제 집계에 사용한 구성 버전으로 만듭니다.
2. `Root`의 `onCommand`에서 그룹 대상과 `target.intent`가 있는 `request-bulk-selection`을 처리합니다. `rowSelection`과 `selected`를 기준으로 선택 여부가 바뀌는 하위 행 ID만 구합니다. `changedRowCount`가 응답에 필요한 ID 수입니다. 그룹 밖의 선택은 유지됩니다.
3. 같은 `requestID`와 `scope`에 `changedRowIDs`를 담아 `resolve-group-leaf-selection`을 전달합니다. 어댑터 요청이 실패하면 같은 식별자로 `fail-group-leaf-selection`을 전달합니다. 현재 실패는 `state.groupSelection.error`에서 읽습니다. 응답을 적용한 뒤 새 `rowSelectionRevision`으로 다시 집계합니다.

집계가 없거나 버전이 맞지 않거나 그룹에 leaf가 없으면 컨트롤이 비활성화됩니다. 요청 중에는 모든 그룹 컨트롤이 `aria-disabled`를 갖되 탭 순서에 남고, 그 요청을 낸 컨트롤만 `aria-busy`를 설정합니다. 부분 선택 상태에서는 `aria-checked="mixed"`가 설정됩니다. 소스, 쿼리, 확정된 선택 또는 그룹 구성이 바뀌면 진행 중인 응답은 무효가 됩니다. 페이지를 바꾸거나 그룹을 접어도 집계의 `scope`가 현재 상태와 일치하면 계속 사용할 수 있습니다.

## 렌더링 계약

- `as`는 element를 고르고 `asChild`는 유효한 child 하나를 채택합니다.
- Body는 accepted row를 기본으로 반복합니다. slot은 `{ row, rowIndex, isGroup }`를 제공하고 `manual`은 명시적인 저수준 Row 구성을 켭니다.
- cell과 leaf header에는 `column="name"`을 사용합니다. 자동 Body 밖에서만 명시적인 `rowId`가 필요합니다.
- 중첩 group header만 `header="employment"`로 schema node를 지정합니다. `HeaderRow`에는 depth prop이 없으며 schema가 중첩 깊이, span, ARIA metadata를 결정합니다.
- `DataTable.Header`는 `<thead>` 앞에 보이는 열의 `<colgroup>`을 렌더링합니다. 첫 번째 header 행에 group이 있으면 고정 레이아웃 table이 너비를 여기서 읽기 때문입니다. grid의 `Header`는 보이는 열을 `grid-template-columns`로 갖고 각 `ColumnHeader`는 그 안의 자리를 갖습니다. 페이지나 theme은 `Header`에 `display: grid`를, `HeaderRow`에 `display: contents`를 줍니다.
- Body slot의 row는 source response에서 추론한 leaf 또는 group cell schema를 보존합니다. Compound `column` prop은 중첩 object와 배열 path를 받습니다.
- native DataTable은 `Caption`이나 `aria-labelledby`로 이름을 붙입니다. Grid와 TreeGrid는 `aria-label` 또는 `aria-labelledby`를 사용합니다.
- DataTable은 native table 의미와 form submission을 유지합니다.
- DataGrid와 DataTreeGrid는 grid/treegrid ARIA, roving tab stop, cursor, edit state를 투영합니다.
- controlled ownership은 mount된 Provider 수명 동안 고정됩니다.
- 열 크기, 측정, scroll, resize는 semantic state가 아니라 host state입니다.

## `as`와 `asChild`

`as`는 기본 element를 바꾸고, `asChild`는 유효한 단일 child에 part의 속성, event, ref를 합칩니다. 기존 input, button, design-system component를 다시 만들지 않고 Tabular binding만 채택할 때 사용합니다.

```vue
<DataTable.FilterControl as-child scope="column" column="name" id="name-search" predicate="contains">
  <TextField type="search" aria-label="사용자 검색" />
</DataTable.FilterControl>

<DataGrid.Editor as-child column="quota">
  <NumberField aria-label="할당량" />
</DataGrid.Editor>
```

`Root`의 `as`나 `asChild`가 mount 뒤에 바뀌어 다른 element로 렌더되면 connection을 새 element에 다시 연결하고 하위 part를 다시 등록합니다.

`asChild`에는 element로 귀결되는 child 하나만 둘 수 있습니다. 구조 part의 native/ARIA 의미를 바꾸는 경우 결과 element가 해당 host 계약을 충족하는지 응용 프로그램이 책임집니다.
