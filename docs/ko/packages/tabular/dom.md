# DOM에서 Tabular 연결하기

`@sectile/dom/tabular`는 semantic controller를 기존 HTML element에 연결합니다. 스타일과 element 생성은 응용 프로그램이 맡고, connection은 native/ARIA 속성, event, focus, form 값, 등록 수명을 관리합니다.

```sh
pnpm add @sectile/dom @sectile/tabular
```

**코드 → DOM**은 기존 HTML element를 유지하면서 sort, row, cell과 source를 connection에 등록하는 흐름을 보여줍니다.

## 생성과 연결

`createDataTable`은 semantic controller와 DOM connection을 함께 만들고, `connectDataTable`은 이미 만든 `@sectile/tabular` controller에 DOM만 연결합니다. DataGrid와 DataTreeGrid도 같은 `create*`/`connect*` 쌍을 제공합니다.

```ts
import { createDataTable } from '@sectile/dom/tabular'

const connection = createDataTable({
  table: document.querySelector<HTMLTableElement>('#users')!,
  columns,
  onCommand(command) {
    if (command.type === 'request-view') resolveView(command.request)
    if (command.type === 'request-value-commit') saveCells(command.requestID, command.changes)
  },
  onSnapshotChange() {
    render(connection.getProjection())
  },
})
```

## source 실행

`connectTabularSource(connection, resolver, { timeoutMs, onError })`는 connection의 모든 `request-view`에 응답하고 각 request가 어떻게 끝났는지 보고합니다. pending request 하나에 속한 `AbortController` 하나와 timer 하나만 가지므로 `dispose()` 뒤에는 남지 않습니다. `reload()`(재시도도 같음), `cancel()`, `replaceResolver()`, `dispose()`를 제공합니다. `timeoutMs`를 넘겨 pending인 request는 중단되고 다시 시도할 수 있는 `TimeoutError`로 실패하며 늦게 온 응답은 버립니다.

`commitValue(request, { signal })`를 주면 같은 source가 편집한 값도 저장합니다. `request-value-commit` command마다 handler를 한 번 실행하며, 반환하면 모든 cell을 저장한 것이고 거절하면 request가 실패합니다. 거절한 오류의 `cells`에 cell을 담으면 그 cell만 실패합니다. 진행 중인 commit마다 `AbortController` 하나를 두고, `commitTimeoutMs`를 주면 timer 하나가 request를 중단시키고 `TimeoutError`로 실패시킵니다. source 교체, `cancel-value-commits`, `dispose()`는 진행 중인 commit을 중단하고 늦게 온 응답은 버립니다. `onCommitError`는 실패마다 한 번 호출됩니다. `commitValue`가 없으면 commit은 `connection.resolveValueCommit(requestID)`나 `connection.failValueCommit(requestID, { error, cells })`를 호출할 때까지 pending으로 남습니다.

root는 `data-state`(load status)를 투영하고 loading이나 refetching일 때 `aria-busy="true"`를 설정합니다. `liveRegion: { message(announcement), throttleMs }`를 주면 root 뒤에 polite `role="status"` region을 둡니다. 문구는 직접 제공하며 500 ms trailing throttle이 연속 안내를 합칩니다. 옵션이 없으면 region도 없습니다.

## element 등록

projection에 실제로 존재하는 row와 cell만 등록할 수 있습니다. render가 교체될 때 반환된 release 함수를 호출합니다.

```ts
const releaseRow = connection.registerRow(rowElement, { rowID: row.id })
const releaseCell = connection.registerCell(cellElement, {
  cell: { rowID: row.id, columnID: 'name' },
})
connection.setHeaderCellAttributes(nameHeader, { columnID: 'name' })

if (!releaseRow.ok || !releaseCell.ok) throw new Error('현재 projection과 DOM이 일치하지 않습니다.')

onRowUnmount(() => {
  releaseCell.value()
  releaseRow.value()
})
```

DataTable은 `HTMLTableRowElement`와 `HTMLTableCellElement`를 사용하고 native table 의미를 유지합니다. DataGrid와 DataTreeGrid는 일반 HTMLElement에 grid/treegrid role, row/column index, selected, expanded, level, position metadata를 투영합니다.

leaf header는 `{ columnID: 'name' }`으로 연결하면 실제 schema의 header node를 찾습니다. 여러 열을 묶는 중첩 group header만 `{ headerNodeID: 'employment' }`를 사용합니다. Vue에서는 각각 `column="name"`, `header="employment"`에 대응합니다.

여러 줄로 된 header는 그 아래 열의 너비를 따릅니다. 페이지가 준비할 것은 root에 따라 다릅니다.

- **DataTable.** `table-layout: fixed`인 native table은 `<col>`이나 첫 번째 행에서만 너비를 읽는데, group header가 있으면 첫 번째 행에 열 하나하나의 너비가 없습니다. 보이는 열마다 `<col>` 하나를 둔 `<colgroup>`을 렌더링하고 각 `<col>`에 `getDataTableColumnAttributes(snapshot, { columnID })`의 속성을 주세요. 그러면 크기 조절도 따라갑니다. table에 줄 너비는 root의 `--sectile-columns-size`에 있습니다.
- **DataGrid와 DataTreeGrid.** header 행을 담는 element에 `data-part="header"`를 지정합니다. connection은 이 element에 보이는 열을 `grid-template-columns`로 쓰고, 각 header를 `grid-column`과 `grid-row`로 배치합니다. 이 element에는 `display: grid`를, 그 안의 행에는 `display: contents`를 주세요. 행의 role은 그대로 유지됩니다. 서버 HTML에는 `getTabularGridHeaderAttributes(context)`가 같은 값을 넣습니다.

`data-first-column`은 header가 몇 번째 줄에 있든 첫 번째로 보이는 열의 header와 cell을 표시합니다.

## 기능 binding

각 `bind*` 함수는 속성과 listener를 함께 연결하고 해제 함수를 반환합니다.

```ts
const releases = [
  connection.bindSortTrigger(nameSortButton, { columnID: 'name' }),
  connection.bindFilterControl(searchInput, {
    scope: 'global', id: 'user-search', predicate: 'search',
    parse: (text) => text.trim() === '' ? null : { text, columnIDs: ['name', 'team'] },
  }),
  connection.bindSelectionControl(rowCheckbox, { rowID: 'user-42' }),
  connection.bindBulkSelectionControl(allCheckbox, { target: { kind: 'all-matching' } }),
  connection.bindColumnResizeHandle(resizeButton, { columnID: 'name', step: 12 }), // 한도는 열 정의에서 옵니다
]

onUnmount(() => releases.forEach((release) => release()))
```

DataTable의 `bindDisclosure`는 group row를 펼치고, DataTreeGrid의 `bindRowDisclosure`는 treegrid expansion을 바꿉니다. DataGrid와 DataTreeGrid의 `bindRowSelectionControl`은 cell cursor와 독립된 행 선택을 관리합니다.

## editor

```ts
const releaseEditor = connection.bindEditor(input, {
  cell: { rowID: 'user-42', columnID: 'quota' },
  parseValue(value) {
    const quota = Number(value)
    return Number.isFinite(quota)
      ? { ok: true, value: quota }
      : { ok: false, error: invalidQuotaError }
  },
  blur: 'commit',
  commitOn: 'settle',
})
```

- `parseValue(text)`는 입력 문자열을 확정할 값으로 바꿉니다. 실패하면 편집이 열린 채로 남고 `aria-invalid`가 설정되며, 실패는 `set-edit-error`로 편집의 오류가 됩니다.
- `readValue(element)`는 select나 직접 만든 control처럼 element에서 값을 직접 읽을 때 씁니다. checkbox는 지정하지 않아도 `checked`를 읽습니다.
- `blur`는 editor에서 포커스가 나갈 때의 동작입니다. `commit`(기본값)은 값을 확정하되 잘못된 값이면 되돌리고 `liveRegion`의 `editReverted`로 알립니다. `cancel`과 `keep`도 있습니다. `ownsFocus(node)`는 editor 안으로 보아야 하는 팝업 node를 알려 줍니다.
- `commitOn: 'change'`는 select나 checkbox처럼 control이 값이 바뀌었다고 알릴 때도 확정합니다.
- `connection.bindEditorError(element, { cell })`은 편집 실패를 설명하는 element를 지정하고 `aria-errormessage`로 editor와 연결합니다. `connection.commitEditor(cell)`과 `connection.cancelEditor(cell)`은 직접 만든 버튼에서 편집을 마칩니다.

DataGrid와 DataTreeGrid는 Enter, F2, 더블 클릭, 문자 키(값을 대체), Backspace와 Delete(빈 값에서 시작)로 편집을 시작하고, Escape, composition, focus transfer, 제거 복구까지 연결합니다. 편집이 열려 있는 동안 source가 그 cell의 값을 바꾸면 편집에 source 값을 담은 `conflict`가 생기며 입력한 값은 덮어쓰지 않습니다. DataTable editor는 control이 값을 알리는 즉시 확정합니다. 값을 어디에 쓰는지는 source의 몫입니다. 열의 `commit`이 `pessimistic`(기본값)이면 저장이 끝난 뒤에 새 값이 보이고, `optimistic`이면 즉시 보이다가 저장이 실패하면 확정된 값으로 돌아갑니다. cell은 `saving`, `save-failed`, `loading`, `error`, `saved`를 긴급한 순서로 `data-state`에 보여 줍니다. `liveRegion`은 `commitFailed({ cell, count })`도 받으며, 사용자가 다른 곳에 있는 동안 저장이 실패하면 이 문구를 읽어 줍니다.

## column size와 controlled 값

```ts
const connection = connectDataGrid({
  controller: grid,
  root: gridElement,
  columnSizes: { name: 240, role: 180 },
  onColumnSizesChange(next) {
    persistedSizes = next
  },
})

connection.syncControlledValues({
  query,
  rowSelection,
  columnState,
  accessState,
  expansion,
  columnSizes: persistedSizes,
})
```

column size는 DOM host 상태이고 semantic column order, hidden, pinning과 분리됩니다. controlled 여부는 connection 수명 동안 바뀌지 않습니다.

## focus와 reveal command

DataGrid와 DataTreeGrid는 현재 cell만 tab stop으로 만들고(현재 cell이 없거나 현재 cell이 mount되지 않은 동안에는 projection이 알려 주는 첫 번째 사용할 수 있는 cell이 유일한 tab stop이며 root는 stop이 아닙니다. `isCellDisabled`로 막은 cell은 projection이 건너뛰므로 서버 HTML과 connection이 같은 cell을 stop으로 삼습니다. `isCellDisabled`의 결과가 행 목록은 그대로인 채 바뀌면 grid는 기존 답을 유지해 stop이 하나로 남고, 응용 프로그램이 `refresh()`를 호출할 때 다시 묻고 stop을 옮깁니다. 그 cell이 cell part의 `disabled`로 막혔거나 mount되지 않았다면 connection이 등록된 cell 가운데 `disabled`와 `isCellDisabled` 어느 쪽도 막지 않은 첫 번째 cell로 stop을 옮기고, 그런 cell이 없으면 root가 stop이 되고, Tab으로 root에 닿으면 포커스를 유지해 그 안의 컨트롤로 이어집니다. 마우스나 스크립트로 root에 포커스를 주면 커서가 없을 때는 stop인 cell로, 커서가 있으면 커서 대상(cell 또는 detail)으로 갑니다. 커서 대상이 mount되지 않았다면 reveal 요청을 보내고, 응용 프로그램이 cell을 표시할 때까지 root가 포커스를 유지한 뒤 포커스가 그 cell로 옮겨 가므로 이때는 헤더 컨트롤을 건너뜁니다. 서버가 렌더링한 HTML은 cell part의 `disabled`를 알 수 없고 가상화된 grid는 기본 커서가 가리키는 cell이나 첫 행, 첫 열을 렌더링하지 않을 수 있으므로, 이런 경우에는 connection이 등록하기 전까지 grid 안에 tab stop이 없습니다. 헤더 버튼과 실패 알림의 다시 시도 버튼은 문서 순서대로 Tab으로 먼저 닿습니다) 방향키, Home/End 계열 이동을 연결합니다. 이동 대상이 projection에는 있지만 mount되지 않았다면 connection은 `reveal-cell` command를 보냅니다. 응용 프로그램은 scroll/virtualizer로 cell을 표시한 뒤 `refresh()`를 호출합니다.

## 정리

```ts
connection.refresh()    // 현재 state를 등록된 모든 element에 다시 투영
connection.disconnect() // listener와 element 등록만 해제
```

`create*`로 connection이 controller까지 소유한 경우 `disconnect()`가 함께 만든 controller도 정리합니다. `connect*`는 외부 controller를 dispose하지 않습니다.
